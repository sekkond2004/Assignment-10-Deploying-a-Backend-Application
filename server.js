const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const { db, User, Task } = require('./database/setup');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// JWT Authentication Middleware
function requireAuth(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
            error: 'Access denied. No token provided.'
        });
    }

    const token = authHeader.substring(7);

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
        next();
    } catch (error) {
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({
                error: 'Token expired. Please log in again.'
            });
        } else if (error.name === 'JsonWebTokenError') {
            return res.status(401).json({
                error: 'Invalid token. Please log in again.'
            });
        } else {
            return res.status(401).json({
                error: 'Token verification failed.'
            });
        }
    }
}

// Test database connection
async function testConnection() {
    try {
        await db.authenticate();
        console.log('Database connection successful.');
    } catch (error) {
        console.error('Database connection failed:', error);
    }
}

testConnection();


// HEALTH ENDPOINT (required for deployment testing)
app.get('/api/health', (req, res) => {
    res.json({
        status: "OK",
        message: "Task API is running",
        environment: process.env.NODE_ENV,
        timestamp: new Date().toISOString()
    });
});


// NEW endpoint for Render auto-deploy test
app.get('/api/info', (req, res) => {
    res.json({
        name: "Task Management API",
        version: "1.0",
        status: "Running",
        deployed: true
    });
});


// ROOT ENDPOINT
app.get('/', (req, res) => {
    res.json({
        message: 'Welcome to Task Management API',
        version: '1.0.0',
        endpoints: {
            health: '/api/health',
            register: 'POST /api/register',
            login: 'POST /api/login',
            tasks: 'GET /api/tasks (requires auth)',
            createTask: 'POST /api/tasks (requires auth)',
            updateTask: 'PUT /api/tasks/:id (requires auth)',
            deleteTask: 'DELETE /api/tasks/:id (requires auth)'
        }
    });
});


// REGISTER USER
app.post('/api/register', async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                error: 'Name, email, and password are required'
            });
        }

        const existingUser = await User.findOne({ where: { email } });

        if (existingUser) {
            return res.status(400).json({
                error: 'User with this email already exists'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const newUser = await User.create({
            name,
            email,
            password: hashedPassword
        });

        res.status(201).json({
            message: 'User registered successfully',
            user: {
                id: newUser.id,
                name: newUser.name,
                email: newUser.email
            }
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to register user' });
    }
});


// LOGIN USER
app.post('/api/login', async (req, res) => {
    try {

        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                error: 'Email and password are required'
            });
        }

        const user = await User.findOne({ where: { email } });

        if (!user) {
            return res.status(401).json({
                error: 'Invalid email or password'
            });
        }

        const validPassword = await bcrypt.compare(password, user.password);

        if (!validPassword) {
            return res.status(401).json({
                error: 'Invalid email or password'
            });
        }

        const token = jwt.sign(
            {
                id: user.id,
                name: user.name,
                email: user.email
            },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN }
        );

        res.json({
            message: "Login successful",
            token: token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email
            }
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Login failed' });
    }
});


// GET TASKS
app.get('/api/tasks', requireAuth, async (req, res) => {

    try {

        const tasks = await Task.findAll({
            where: { userId: req.user.id },
            order: [['createdAt', 'DESC']]
        });

        res.json({
            message: "Tasks retrieved",
            total: tasks.length,
            tasks: tasks
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Failed to fetch tasks" });
    }
});


// CREATE TASK
app.post('/api/tasks', requireAuth, async (req, res) => {

    try {

        const { title, description, priority = "medium" } = req.body;

        if (!title) {
            return res.status(400).json({
                error: "Title is required"
            });
        }

        const task = await Task.create({
            title,
            description,
            priority,
            completed: false,
            userId: req.user.id
        });

        res.status(201).json({
            message: "Task created",
            task: task
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Failed to create task" });
    }
});


// UPDATE TASK
app.put('/api/tasks/:id', requireAuth, async (req, res) => {

    try {

        const task = await Task.findOne({
            where: {
                id: req.params.id,
                userId: req.user.id
            }
        });

        if (!task) {
            return res.status(404).json({
                error: "Task not found"
            });
        }

        await task.update(req.body);

        res.json({
            message: "Task updated",
            task: task
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Failed to update task" });
    }
});


// DELETE TASK
app.delete('/api/tasks/:id', requireAuth, async (req, res) => {

    try {

        const task = await Task.findOne({
            where: {
                id: req.params.id,
                userId: req.user.id
            }
        });

        if (!task) {
            return res.status(404).json({
                error: "Task not found"
            });
        }

        await task.destroy();

        res.json({
            message: "Task deleted"
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Failed to delete task" });
    }
});


// ERROR HANDLING
app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({
        error: "Internal server error"
    });
});


// START SERVER
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});