# String Analyzer Service (Template)

## Description
A RESTful API service that analyzes strings and stores computed properties such as length, palindrome check, character counts, and timestamps. This repository is a template demonstrating backend fundamentals: API design, validation, and persistence.

## Features
For each analyzed string the service computes and stores:
- **length** — total number of characters
- **is_palindrome** — whether the string reads the same backward
- **vowel_count** — number of vowels (a, e, i, o, u)
- **consonant_count** — number of consonants
- **word_count** — number of words
- **timestamp** — time when the string was analyzed

## Tech Stack
- **Runtime:** Node.js  
- **Framework:** Express.js  
- **Persistence:** MySQL / SQLite / MongoDB (choose one)  
- **ORM/ODM:** Sequelize / Mongoose (optional)  
- **Tools:** Postman or cURL for testing

## Installation
1. Clone the repository:
```bash
git clone https://github.com/<your-username>/string-analyzer-service.git
cd string-analyzer-service
```
2. Install dependencies:
```bash
npm install
```
3. Copy and edit environment variables:
```bash
cp .env.example .env
# then edit .env
```

## Environment variables
Create a `.env` file and set at minimum:
```
PORT=5000
DATABASE_URL=your_database_connection_string
NODE_ENV=development
```
Replace placeholders with appropriate values for your environment.

## Run the app
- Development:
```bash
npm run dev
```
- Production:
```bash
npm start
```

## API Endpoints

- **POST** `/api/analyze`  
    Analyze a given string.

    Request body:
    ```json
    {
        "text": "madam"
    }
    ```
    Response example:
    ```json
    {
        "text": "madam",
        "length": 5,
        "is_palindrome": true,
        "vowel_count": 2,
        "consonant_count": 3,
        "word_count": 1,
        "timestamp": "2025-10-20T14:00:00Z"
    }
    ```

- **GET** `/api/strings`  
    Fetch all analyzed strings.

- **GET** `/api/strings/:id`  
    Fetch a single analyzed string by ID.

- **DELETE** `/api/strings/:id`  
    Delete an analyzed record.

## Folder structure
```
string-analyzer-service/
├── database.sqlite
├── server.js
└── README.md
```

## Testing
Use Postman or cURL. Example:
```bash
curl -X POST http://localhost:5000/api/analyze \
    -H "Content-Type: application/json" \
    -d '{"text":"hello"}'
```

## Future improvements
- Add language detection
- Add text sentiment analysis
- Add a frontend dashboard to visualize data
- Add unit and integration tests

## Contributing
Make changes on a feature branch, open a pull request, and include tests where applicable. Update README with any breaking changes.

## Author
**Olayode Racheal Oluwayemisi**  
Backend Engineer | Full Stack Developer  
GitHub: https://github.com/<your-username>  
LinkedIn: https://linkedin.com/in/<your-profile>

## License
This project is licensed under the **MIT License**. Replace or update as needed for your project.
