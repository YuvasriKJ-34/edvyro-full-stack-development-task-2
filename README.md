# EdVyro Full Stack Development - Task 2

## REST API and Persistent Data

This project implements a REST API for managing internship records using Node.js, Express.js, and SQLite.

## Features

- RESTful CRUD API
- SQLite persistent database
- Create, Read, Update and Delete internships
- Search internships
- Filter by domain and mode
- Pagination support
- Input validation
- Duplicate ID validation
- Consistent JSON error responses
- Automated API tests

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Check API health |
| GET | `/api/internships` | List internships |
| GET | `/api/internships/:id` | Get an internship |
| POST | `/api/internships` | Create an internship |
| PATCH | `/api/internships/:id` | Update an internship |
| DELETE | `/api/internships/:id` | Delete an internship |

## Technologies

- Node.js
- Express.js
- SQLite
- JavaScript
- REST API
- Node.js Test Runner

## How to Run

```bash
npm install
npm run seed
npm start
