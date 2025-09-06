# LabelCheck Server

A Node.js API server for analyzing nutrition labels using Google Cloud Vision OCR technology. This server processes uploaded images of nutrition labels and extracts nutritional information to help users make informed food choices.

## Features

- **OCR Processing**: Uses Google Cloud Vision API to extract text from nutrition label images
- **Nutrition Analysis**: Analyzes extracted data for carbohydrates, sodium, saturated fat, and trans fat
- **Health Classification**: Categorizes foods as GREEN, YELLOW, or RED based on nutritional content
- **User Authentication**: JWT-based authentication system with role-based access
- **Scan History**: Tracks user scan history and generates reports
- **Database Integration**: PostgreSQL database with Sequelize ORM

## Prerequisites

- Node.js (v14 or higher)
- PostgreSQL database
- Google Cloud Vision API credentials
- npm or yarn package manager

## Installation

1. **Clone the repository**
   ```bash
   git clone <your-repo-url>
   cd LabelCheckServer
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   ```
   
   Edit the `.env` file with your configuration:
   ```env
   NODE_ENV=production
   PORT=3000
   
   # Database Configuration
   DB_HOST=your-database-host
   DB_PORT=5432
   DB_NAME=labelcheck
   DB_USER=your-db-username
   DB_PASS=your-db-password
   
   # JWT Secret
   JWT_SECRET=your-super-secret-jwt-key
   
   # Google Cloud Vision API
   GCV_KEY_FILE=./gcv_key.json
   ```

4. **Set up Google Cloud Vision API**
   - Create a Google Cloud project
   - Enable the Vision API
   - Create a service account and download the JSON key file
   - Place the key file as `gcv_key.json` in the project root

5. **Set up the database**
   ```bash
   # Create PostgreSQL database
   createdb labelcheck
   
   # The server will automatically create tables on first run
   ```

## Running the Server

### Development
```bash
npm run dev
```

### Production
```bash
npm start
```

The server will start on the port specified in your `.env` file (default: 3000).

## API Endpoints

### Authentication
- `POST /auth/register` - Register a new user
- `POST /auth/login` - Login user
- `POST /auth/logout` - Logout user

### Scanning
- `POST /scan` - Upload and analyze nutrition label image (requires authentication)

### Reports
- `GET /reports` - Get scan reports (admin only)
- `GET /reports/:id` - Get specific report

### Health Check
- `GET /ping` - Health check endpoint

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `NODE_ENV` | Environment mode | `production` |
| `PORT` | Server port | `3000` |
| `DB_HOST` | Database host | `localhost` |
| `DB_PORT` | Database port | `5432` |
| `DB_NAME` | Database name | `labelcheck` |
| `DB_USER` | Database username | `lc_user` |
| `DB_PASS` | Database password | `lc_pass` |
| `JWT_SECRET` | JWT signing secret | Required |
| `GCV_KEY_FILE` | Google Cloud Vision key file path | `./gcv_key.json` |

## Deployment

### Using Heroku

1. **Install Heroku CLI**
2. **Create Heroku app**
   ```bash
   heroku create your-app-name
   ```

3. **Set environment variables**
   ```bash
   heroku config:set NODE_ENV=production
   heroku config:set DB_HOST=your-db-host
   heroku config:set DB_NAME=your-db-name
   heroku config:set DB_USER=your-db-user
   heroku config:set DB_PASS=your-db-password
   heroku config:set JWT_SECRET=your-jwt-secret
   ```

4. **Deploy**
   ```bash
   git push heroku main
   ```

### Using Docker

1. **Build the image**
   ```bash
   docker build -t labelcheck-server .
   ```

2. **Run the container**
   ```bash
   docker run -p 3000:3000 --env-file .env labelcheck-server
   ```

### Using Railway/Render/DigitalOcean

1. Connect your GitHub repository
2. Set environment variables in the platform dashboard
3. Deploy from the main branch

## Database Schema

The application uses the following main models:
- **Users**: User accounts with authentication
- **ScanHistory**: Records of nutrition label scans
- **Reports**: Generated reports for administrators

## Security Considerations

- Change the default JWT secret in production
- Use environment variables for sensitive configuration
- Implement rate limiting for API endpoints
- Validate and sanitize all user inputs
- Use HTTPS in production

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

MIT License - see LICENSE file for details

## Support

For issues and questions, please create an issue in the GitHub repository.
