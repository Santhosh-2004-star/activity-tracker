const express = require("express");
const Activity = require("../models/Activity");
const authMiddleware = require("../middleware/auth");

const router = express.Router();

// Apply auth middleware to all routes
router.use(authMiddleware);

// GET all activities for a user
router.get("/:userId", async (req, res) => {
  try {
    // Ensure user can only access their own activities
    if (req.user.id !== req.params.userId) {
      return res.status(403).json({ msg: "Access denied" });
    }
    
    const activities = await Activity.find({ userId: req.params.userId })
      .sort({ date: -1, time: -1 });
    res.json(activities);
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: "Server error" });
  }
});

// ADD activity
router.post("/", async (req, res) => {
  try {
    const { userId, date, time, activity, status } = req.body;
    
    // Validation
    if (!userId || !date || !time || !activity) {
      return res.status(400).json({ msg: "Please fill all fields" });
    }
    
    // Ensure user can only add activities for themselves
    if (req.user.id !== userId) {
      return res.status(403).json({ msg: "Access denied" });
    }
    
    const newActivity = new Activity({ 
      userId, 
      date, 
      time, 
      activity, 
      status: status || "pending" 
    });
    
    await newActivity.save();
    res.json(newActivity);
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: "Server error" });
  }
});

// UPDATE activity
router.put("/:id", async (req, res) => {
  try {
    const activity = await Activity.findById(req.params.id);
    
    if (!activity) {
      return res.status(404).json({ msg: "Activity not found" });
    }
    
    // Ensure user can only update their own activities
    if (req.user.id !== activity.userId) {
      return res.status(403).json({ msg: "Access denied" });
    }
    
    const updated = await Activity.findByIdAndUpdate(
      req.params.id, 
      req.body, 
      { new: true, runValidators: true }
    );
    
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: "Server error" });
  }
});

// DELETE activity
router.delete("/:id", async (req, res) => {
  try {
    const activity = await Activity.findById(req.params.id);
    
    if (!activity) {
      return res.status(404).json({ msg: "Activity not found" });
    }
    
    // Ensure user can only delete their own activities
    if (req.user.id !== activity.userId) {
      return res.status(403).json({ msg: "Access denied" });
    }
    
    await Activity.findByIdAndDelete(req.params.id);
    res.json({ msg: "Deleted successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: "Server error" });
  }
});

module.exports = router;