exports.shape = u => ({ name: u.name, email: u.email, profile: { age: u.age, height: u.height, weight: u.weight, preference: u.preference },
  preferences: { theme: u.theme, compact: u.compact }, targets: { steps: u.t_steps, calories: u.t_calories, water: u.t_water, workout: u.t_workout } });
