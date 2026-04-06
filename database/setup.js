const { Sequelize, DataTypes } = require('sequelize');
const fs = require('fs');
require('dotenv').config();

// Ensure database directory exists
if (!fs.existsSync('./database')) {
    fs.mkdirSync('./database');
}

// Database name fallback
const dbName = process.env.DB_NAME || 'tasks.db';

// Initialize database connection
const db = new Sequelize({
    dialect: 'sqlite',
    storage: `database/${dbName}`,
    logging: false
});


// USER MODEL
const User = db.define('User', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    name: {
        type: DataTypes.STRING,
        allowNull: false
    },
    email: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true
    },
    password: {
        type: DataTypes.STRING,
        allowNull: false
    }
});


// TASK MODEL
const Task = db.define('Task', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    title: {
        type: DataTypes.STRING,
        allowNull: false
    },
    description: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    completed: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    priority: {
        type: DataTypes.STRING,
        defaultValue: 'medium'
    }
});


// RELATIONSHIPS
User.hasMany(Task, { foreignKey: 'userId' });
Task.belongsTo(User, { foreignKey: 'userId' });


// INITIALIZE DATABASE
async function initializeDatabase() {
    try {
        await db.authenticate();
        console.log('Database connected.');

        await db.sync({ force: false });
        console.log('Database synced.');
    } catch (error) {
        console.error('Database connection error:', error);
    }
}

initializeDatabase();


module.exports = {
    db,
    User,
    Task
};