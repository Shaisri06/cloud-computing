const m = require("mongoose"), S = m.Schema;
const user = { type: S.Types.ObjectId, ref: "User", required: true, index: true };
const num = (d = 0) => ({ type: Number, default: d, min: 0 });
const mk = (n, d) => m.model(n, new S({ user, ...d }, { timestamps: true }));

exports.User = m.model("User", new S({
  name: { type: String, default: "Shaisri", trim: true, maxlength: 50 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  profile: { age: Number, height: Number, weight: Number, preference: { type: String, maxlength: 100 } },
  preferences: { theme: { type: String, enum: ["light", "dark"], default: "light" }, compact: { type: Boolean, default: false } },
  targets: { steps: num(10000), calories: num(500), water: num(2000), workout: num(45) }
}, { timestamps: true }));

exports.Activity = mk("Activity", {
  type: { type: String, required: true, enum: ["Walking", "Running", "Cycling", "Swimming", "Gym", "Other"] },
  duration: { type: Number, required: true, min: 1 }, steps: num(), distance: num(), calories: num(),
  intensity: { type: String, enum: ["Low", "Medium", "High"], default: "Medium" },
  date: { type: Date, default: Date.now, index: true }
});
exports.Workout = mk("Workout", {
  name: { type: String, required: true, maxlength: 100 },
  category: { type: String, enum: ["Strength", "Cardio", "HIIT", "Yoga", "Flexibility", "Other"], default: "Strength" },
  duration: { type: Number, required: true, min: 1 },
  exercises: [{ _id: false, name: { type: String, required: true, maxlength: 100 }, sets: num(), reps: num(), weight: { type: String, maxlength: 40, default: "" } }],
  date: { type: Date, default: Date.now, index: true }
});
exports.Meal = mk("Meal", {
  name: { type: String, required: true, maxlength: 100 },
  mealType: { type: String, enum: ["Breakfast", "Lunch", "Dinner", "Snack"], default: "Breakfast" },
  serving: { type: String, maxlength: 50, default: "" }, calories: num(), protein: num(), carbs: num(), fat: num(),
  date: { type: Date, default: Date.now, index: true }
});
exports.Water = mk("Water", { amount: { type: Number, required: true, min: 1, max: 5000 }, date: { type: Date, default: Date.now, index: true } });
exports.Sleep = mk("Sleep", {
  bedtime: { type: String, required: true, match: /^\d{2}:\d{2}$/ }, wake: { type: String, required: true, match: /^\d{2}:\d{2}$/ },
  duration: num(), quality: { type: String, enum: ["Poor", "Fair", "Good", "Excellent"], default: "Good" },
  mood: { type: String, enum: ["Happy", "Energetic", "Normal", "Tired", "Stressed"], default: "Normal" },
  date: { type: Date, default: Date.now, index: true }
});
exports.Goal = mk("Goal", {
  title: { type: String, required: true, maxlength: 100 }, target: { type: Number, required: true, min: 0.01 },
  current: num(), unit: { type: String, maxlength: 20, default: "" }, deadline: Date
});
exports.Habit = mk("Habit", {
  name: { type: String, required: true, maxlength: 100 },
  frequency: { type: String, enum: ["Daily", "Weekdays", "Weekly"], default: "Daily" },
  history: [String]
});
