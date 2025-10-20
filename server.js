import express from "express";
import bodyParser from "body-parser";
import helmet from "helmet";
import { body, query, validateResult } from "express-validator";
import { Sequelize, DataTypes } from "sequelize";
import crypto from "crypto";
import process from "process";

const app = express();
app.use(helmet());
app.use(bodyParser.json());

const sequelize = new Sequelize({
    dialect: "sqlite",
    storage: "./database.sqlite",
    logging: false
});

const stringEntry = sequelize.define("StringEntry", {
    id: {type: DataTypes.STRING,
        primaryKey: true 
    }, //sha 256
    value: { type: DataTypes.TEXT,
        allowNull: false, unique: true
    },
    properties: { type: DataTypes.JSON, allowNull: false },
    created_at: { type: DataTypes.JSON, allowNull: false, defaultValue: Sequelize.NOW }
}, {
    timestamps: false,
    tableName: "string_entries"
});

