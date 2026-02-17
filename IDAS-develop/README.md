# IDAS - Industrial Data Acquisition System

A modern, real-time dashboard for monitoring industrial temperature sensors across multiple base units. Built with Next.js, Node.js, and WebSocket technology.

## Features

- 🔥 **Real-time Monitoring**: Live temperature readings from 6 sensors per base unit
- 📊 **Interactive Dashboard**: Modern UI with animations and responsive design
- 🌐 **WebSocket Communication**: Real-time data streaming between devices and dashboard
- 📈 **Data Visualization**: Charts and graphs for temperature trends
- 🎨 **Modern Design**: Glass-morphism effects and smooth animations
- 📱 **Responsive**: Works on desktop, tablet, and mobile devices

## Architecture

```
Base Units (Arduino/Raspberry Pi) → Node.js Backend → Next.js Frontend
     ↓                                    ↓              ↓
Temperature Sensors              WebSocket Server    Dashboard UI
(6 per base unit)                (Express + Socket.io)  (React + Tailwind)
```

## Project Structure

```
IDAS/
├── frontend/                 # Next.js React application
│   ├── app/                 # App router pages and components
│   ├── components/          # Reusable UI components
│   └── hooks/              # Custom React hooks
├── backend/               # Node.js Express server
│   └── server.js          # Main server with WebSocket support
└── package.json           # Root package configuration
```

## Quick Start

### Prerequisites

- Node.js 18+ 
- npm or yarn

### Installation

1. **Install all dependencies:**
   ```bash
   npm run install:all
   ```

2. **Start the development servers:**
   ```bash
   npm run dev
   ```

This will start:
- Backend server on `http://localhost:5000`
- Frontend development server on `http://localhost:3000`

### Manual Setup

If you prefer to run servers separately:

**Backend:**
```bash
cd backend
npm install
npm run dev
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

## API Endpoints

### Backend API

- `GET /api/baseunits` - Get all base units data
- `GET /api/baseunits/:id` - Get specific base unit data
- `POST /api/sensor-data` - Receive sensor data from external devices

### WebSocket Events

- `sensorData` - Real-time sensor readings
- `baseUnitUpdate` - Base unit status updates
- `initialData` - Initial data on connection

## Data Format

### Sensor Data Format
```json
{
  "node": 0,
  "base": 1,
  "temperatures": ["25.5", "NAN", "30.2", "NAN", "28.1", "26.8"],
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

### Base Unit Structure
```json
{
  "id": 1,
  "temperatures": ["25.5", "NAN", "30.2", "NAN", "28.1", "26.8"],
  "lastUpdate": "2024-01-15T10:30:00.000Z",
  "status": "online"
}
```

## External Device Integration

To send data from Arduino/Raspberry Pi devices:

```javascript
// Example HTTP POST request
const sensorData = {
  node: 0,
  base: 1,
  temperatures: ["25.5", "NAN", "30.2", "NAN", "28.1", "26.8"]
};

fetch('http://localhost:5000/api/sensor-data', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify(sensorData)
});
```

## Technologies Used

### Frontend
- **Next.js 14** - React framework with App Router
- **TypeScript** - Type-safe JavaScript
- **Tailwind CSS** - Utility-first CSS framework
- **Framer Motion** - Animation library
- **Recharts** - Chart library
- **Socket.io Client** - WebSocket communication

### Backend
- **Node.js** - JavaScript runtime
- **Express** - Web framework
- **Socket.io** - WebSocket library
- **CORS** - Cross-origin resource sharing

## Development

### Available Scripts

- `npm run dev` - Start both frontend and backend
- `npm run dev:frontend` - Start only frontend
- `npm run dev:backend` - Start only backend
- `npm run build` - Build for production
- `npm run install:all` - Install all dependencies

### Environment Variables

Create a `.env` file in the backend directory:

```env
PORT=5000
NODE_ENV=development
```

## Production Deployment

1. **Build the frontend:**
   ```bash
   npm run build
   ```

2. **Start the backend:**
   ```bash
   npm start
   ```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Support

For issues and questions, please create an issue in the repository.
