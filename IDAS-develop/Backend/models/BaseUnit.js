const mongoose = require('mongoose');

const temperatureReadingSchema = new mongoose.Schema({
  value: {
    type: String,
    required: true
  },
  isValid: {
    type: Boolean,
    default: function() {
      return this.value !== 'NAN' && this.value !== null && this.value !== undefined;
    }
  },
  numericValue: {
    type: Number,
    default: function() {
      if (this.isValid) {
        return parseFloat(this.value);
      }
      return null;
    }
  }
}, { _id: false });

const baseUnitSchema = new mongoose.Schema({
  id: {
    type: Number,
    required: true,
    unique: true
  },
  temperatures: [temperatureReadingSchema],
  lastUpdate: {
    type: Date,
    default: Date.now
  },
  status: {
    type: String,
    enum: ['online', 'offline', 'warning'],
    default: 'offline'
  },
  totalReadings: {
    type: Number,
    default: 0
  },
  validReadings: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

// Index for faster queries
baseUnitSchema.index({ id: 1 });
baseUnitSchema.index({ lastUpdate: -1 });
baseUnitSchema.index({ status: 1 });

// Virtual for average temperature
baseUnitSchema.virtual('averageTemperature').get(function() {
  const validTemps = this.temperatures
    .filter(temp => temp.isValid)
    .map(temp => temp.numericValue);
  
  if (validTemps.length === 0) return null;
  
  return validTemps.reduce((sum, temp) => sum + temp, 0) / validTemps.length;
});

// Virtual for temperature range
baseUnitSchema.virtual('temperatureRange').get(function() {
  const validTemps = this.temperatures
    .filter(temp => temp.isValid)
    .map(temp => temp.numericValue);
  
  if (validTemps.length === 0) return { min: null, max: null };
  
  return {
    min: Math.min(...validTemps),
    max: Math.max(...validTemps)
  };
});

// Method to update temperatures
baseUnitSchema.methods.updateTemperatures = function(temperatureArray) {
  this.temperatures = temperatureArray.map(temp => {
    const tempStr = temp.toString().toUpperCase();
    const isValid = !['NAN', 'DISCONNECTED', 'NULL', 'UNDEFINED', ''].includes(tempStr) && 
                    temp !== null && temp !== undefined &&
                    !isNaN(parseFloat(temp));
    
    return {
      value: temp.toString(),
      isValid: isValid,
      numericValue: isValid ? parseFloat(temp) : null
    };
  });
  
  this.lastUpdate = new Date();
  this.totalReadings += 1;
  this.validReadings += this.temperatures.filter(temp => temp.isValid).length;
  
  // Update status based on valid readings
  const validCount = this.temperatures.filter(temp => temp.isValid).length;
  if (validCount === 0) {
    this.status = 'offline';
  } else if (validCount < 6) {
    this.status = 'warning';
  } else {
    this.status = 'online';
  }
  
  return this.save();
};

module.exports = mongoose.model('BaseUnit', baseUnitSchema);
