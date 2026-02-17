const mongoose = require('mongoose');

const sensorReadingSchema = new mongoose.Schema({
  node: {
    type: Number,
    required: true
  },
  base: {
    type: Number,
    required: true
  },
  temperatures: [{
    value: String,
    isValid: Boolean,
    numericValue: { type: Number, default: null }
  }],
  timestamp: {
    type: Date,
    default: Date.now
  },
  averageTemperature: {
    type: Number,
    default: null,
    required: false
  },
  validReadingCount: {
    type: Number,
    default: function() {
      return this.temperatures.filter(temp => temp.isValid).length;
    }
  }
}, {
  timestamps: true
});

// Indexes for efficient querying
sensorReadingSchema.index({ base: 1, timestamp: -1 });
sensorReadingSchema.index({ timestamp: -1 });
sensorReadingSchema.index({ base: 1 });

// Static method to get recent readings for a base unit
sensorReadingSchema.statics.getRecentReadings = function(baseId, limit = 100) {
  return this.find({ base: baseId })
    .sort({ timestamp: -1 })
    .limit(limit);
};

// Static method to get readings by time range
sensorReadingSchema.statics.getReadingsByTimeRange = function(baseId, startTime, endTime) {
  return this.find({
    base: baseId,
    timestamp: {
      $gte: startTime,
      $lte: endTime
    }
  }).sort({ timestamp: -1 });
};

// Static method to get average temperature by hour
sensorReadingSchema.statics.getHourlyAverages = function(baseId, hours = 24) {
  const startTime = new Date(Date.now() - hours * 60 * 60 * 1000);
  
  return this.aggregate([
    {
      $match: {
        base: baseId,
        timestamp: { $gte: startTime }
      }
    },
    {
      $group: {
        _id: {
          year: { $year: '$timestamp' },
          month: { $month: '$timestamp' },
          day: { $dayOfMonth: '$timestamp' },
          hour: { $hour: '$timestamp' }
        },
        avgTemperature: { $avg: '$averageTemperature' },
        count: { $sum: 1 }
      }
    },
    {
      $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1, '_id.hour': 1 }
    }
  ]);
};

module.exports = mongoose.model('SensorReading', sensorReadingSchema);
