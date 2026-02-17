# MongoDB Setup for IDAS

## 1. Create Environment File

Create a `.env` file in the `backend` directory with your MongoDB connection string:

```bash
# Copy the example file
cp backend/env.example backend/.env
```

Then edit `backend/.env` and replace the MongoDB URI with your actual connection string:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/idas?retryWrites=true&w=majority
```

## 2. MongoDB Connection String Examples

### Local MongoDB
```env
MONGODB_URI=mongodb://localhost:27017/idas
```

### MongoDB Atlas (Cloud)
```env
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/idas?retryWrites=true&w=majority
```

### MongoDB with Authentication
```env
MONGODB_URI=mongodb://username:password@localhost:27017/idas
```

## 3. Install Dependencies

```bash
# Install all dependencies
npm run install:all

# Or install backend dependencies only
cd backend
npm install
```

## 4. Start the Application

```bash
# Start both frontend and backend
npm run dev

# Or start backend only
cd backend
npm run dev
```

## 5. Database Collections

The application will automatically create these collections:

- **baseunits**: Stores base unit information and current status
- **sensorreadings**: Stores historical sensor data

## 6. API Endpoints

### Base Units
- `GET /api/baseunits` - Get all base units
- `GET /api/baseunits/:id` - Get specific base unit

### Sensor Data
- `POST /api/sensor-data` - Receive sensor data from devices
- `GET /api/sensor-readings/:baseId` - Get recent readings for a base unit
- `GET /api/sensor-readings/:baseId/hourly` - Get hourly averages

## 7. Data Structure

### Base Unit Document
```json
{
  "_id": "ObjectId",
  "id": 1,
  "temperatures": [
    {"value": "25.5", "isValid": true, "numericValue": 25.5},
    {"value": "NAN", "isValid": false, "numericValue": null}
  ],
  "lastUpdate": "2024-01-15T10:30:00.000Z",
  "status": "online",
  "totalReadings": 150,
  "validReadings": 120
}
```

### Sensor Reading Document
```json
{
  "_id": "ObjectId",
  "node": 0,
  "base": 1,
  "temperatures": [
    {"value": "25.5", "isValid": true, "numericValue": 25.5}
  ],
  "timestamp": "2024-01-15T10:30:00.000Z",
  "averageTemperature": 25.5,
  "validReadingCount": 6
}
```

## 8. Troubleshooting

### Connection Issues
- Check your MongoDB connection string
- Ensure MongoDB is running (for local instances)
- Verify network access (for cloud instances)
- Check firewall settings

### Database Issues
- The application will create collections automatically
- Check MongoDB logs for any errors
- Verify database permissions

## 9. Production Considerations

- Use environment variables for sensitive data
- Set up proper MongoDB authentication
- Configure connection pooling
- Set up database backups
- Monitor database performance
