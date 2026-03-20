const mongoose = require("mongoose");

const ActivitySchema = new mongoose.Schema({
  userId: { 
    type: String, 
    required: true,
    index: true
  },
  date: { 
    type: String, 
    required: true 
  },
  time: { 
    type: String, 
    required: true 
  },
  activity: { 
    type: String, 
    required: true,
    trim: true,
    maxlength: 200
  },
  status: { 
    type: String, 
    default: "pending",
    enum: ["pending", "completed"]
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Compound index for better query performance
ActivitySchema.index({ userId: 1, date: -1 });

module.exports = mongoose.model("Activity", ActivitySchema);