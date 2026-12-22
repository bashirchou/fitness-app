const EXERCISE_NAMES = [
  'Incline Bench Press', 'Decline Bench Press', 'Dumbbell Bench Press', 'Incline Dumbbell Press',
  'Dumbbell Fly', 'Cable Fly', 'Diamond Push-Ups', 'Lat Pulldown', 'Dumbbell Row',
  'Seated Cable Row', 'T-Bar Row', 'Romanian Deadlift', 'Sumo Deadlift', 'Face Pulls',
  'Inverted Rows', 'Arnold Press', 'Dumbbell Shoulder Press', 'Lateral Raises', 'Front Raises',
  'Reverse Fly', 'Barbell Curl', 'Dumbbell Curl', 'Hammer Curl', 'Preacher Curl',
  'Concentration Curl', 'Tricep Pushdown', 'Skull Crushers', 'Overhead Tricep Extension',
  'Close-Grip Bench Press', 'Wrist Curls', 'Reverse Wrist Curls', 'Front Squat', 'Goblet Squat',
  'Bulgarian Split Squat', 'Leg Press', 'Leg Extension', 'Walking Lunges', 'Reverse Lunges',
  'Step-Ups', 'Leg Curl', 'Nordic Hamstring Curl', 'Hip Thrust', 'Glute Bridge',
  'Cable Kickbacks', 'Standing Calf Raise', 'Seated Calf Raise', 'Crunches', 'Sit-Ups',
  'Hanging Leg Raises', 'Reverse Crunches', 'Plank', 'Side Plank', 'Russian Twists',
  'Ab Wheel Rollout', 'Back Extensions', 'Superman', 'Burpees', 'Mountain Climbers',
  'Jumping Jacks', 'Wall Sit', 'Stretching', 'Hip Flexor Stretch', 'Hamstring Stretch',
  'Quad Stretch', 'Chest Stretch', 'Shoulder Stretch', 'Neck Curls', 'Chest Dips', 'Pull-Ups',
  'Chin-Ups', 'Push-Ups', 'Bench Press', 'Squat', 'Deadlift', 'Overhead Press', 'Barbell Row',
  'Box Jumps', 'Battle Ropes', 'Jump Rope', 'Running', 'Cycling', 'Rowing', 'Swimming', 'Walking',
  'Handstand Push-Ups', 'Pistol Squats', 'Muscle-Ups', 'Human Flag', 'L-Sit', 'Dips', 'Dead Hang',
  'Cable Chest Press', 'Standing Cable Chest Press', 'Single Arm Cable Chest Press',
  'High-to-Low Cable Fly', 'Low-to-High Cable Fly', 'Mid Cable Fly', 'Single Arm Cable Fly',
  'Cable Crossover', 'Cable Incline Fly', 'Cable Decline Fly', 'Cable Pullover', 'Cable Pec Fly',
  'Cable Squeeze Press', 'Straight Arm Cable Pulldown', 'Cable Lat Pulldown',
  'Wide Grip Lat Pulldown', 'Close Grip Lat Pulldown', 'Reverse Grip Lat Pulldown',
  'Single Arm Lat Pulldown', 'Neutral Grip Lat Pulldown', 'V-Bar Lat Pulldown', 'Rope Lat Pulldown',
  'Cable Seated Row', 'Close Grip Cable Row', 'Wide Grip Cable Row', 'Single Arm Cable Row',
  'Neutral Grip Cable Row', 'Reverse Grip Cable Row', 'Underhand Cable Row', 'Cable High Row',
  'Cable Low Row', 'Cable Face Pull', 'Cable Rear Delt Row', 'Cable Shrugs', 'Cable Pull Through',
  'Cable Back Extension', 'Cable Lateral Raise', 'Single Arm Cable Lateral Raise',
  'Behind the Back Cable Lateral Raise', 'Cable Front Raise', 'Single Arm Cable Front Raise',
  'Cable Rear Delt Fly', 'Reverse Cable Fly', 'Bent Over Cable Rear Delt Fly', 'Cable Shoulder Press',
  'Single Arm Cable Shoulder Press', 'Cable Upright Row', 'Cable Y Raise', 'Cable External Rotation',
  'Cable Internal Rotation', 'Cable Bicep Curl', 'Straight Bar Cable Curl', 'EZ Bar Cable Curl',
  'Rope Cable Curl', 'Single Arm Cable Curl', 'Bayesian Cable Curl', 'Behind the Body Cable Curl',
  'Cable Preacher Curl', 'High Cable Curl', 'Double Bicep Cable Curl', 'Cross Body Cable Curl',
  'Cable Hammer Curl', 'Rope Hammer Curl', 'Reverse Cable Curl', 'Cable Concentration Curl',
  'Cable Tricep Pushdown', 'Rope Tricep Pushdown', 'Straight Bar Tricep Pushdown',
  'V-Bar Tricep Pushdown', 'Reverse Grip Tricep Pushdown', 'Single Arm Cable Pushdown',
  'Cross Body Cable Tricep Extension', 'Cable Overhead Tricep Extension',
  'Rope Overhead Tricep Extension', 'Single Arm Overhead Cable Extension', 'Cable Skull Crusher',
  'Cable Tricep Kickback', 'Single Arm Cable Kickback', 'Cable Reverse Grip Extension',
  'Cable Wrist Curl', 'Cable Reverse Wrist Curl', 'Cable Finger Curl', 'Cable Squat',
  'Cable Front Squat', 'Cable Goblet Squat', 'Cable Split Squat', 'Cable Reverse Lunge',
  'Cable Forward Lunge', 'Cable Walking Lunge', 'Cable Lateral Lunge', 'Cable Leg Extension',
  'Cable Leg Curl', 'Cable Standing Leg Curl', 'Cable Lying Leg Curl', 'Cable Hip Flexion',
  'Cable Hip Adduction', 'Cable Hip Abduction', 'Cable Standing Calf Raise', 'Cable Kickback',
  'Cable Glute Kickback', 'Single Leg Cable Glute Kickback', 'Cable Romanian Deadlift',
  'Cable Deadlift', 'Cable Glute Pull Through', 'Cable Hip Extension', 'Cable Donkey Kick',
  'Cable Standing Hip Abduction', 'Cable Standing Hip Adduction', 'Cable Glute Bridge',
  'Cable Hip Thrust', 'Cable Crunch', 'Kneeling Cable Crunch', 'Standing Cable Crunch',
  'Cable Reverse Crunch', 'Cable Woodchopper', 'High-to-Low Cable Woodchopper',
  'Low-to-High Cable Woodchopper', 'Cable Russian Twist', 'Cable Side Bend', 'Cable Pallof Press',
  'Single Arm Cable Pallof Press', 'Cable Anti-Rotation Hold', 'Cable Rotation', 'Cable Lift',
  'Cable Chop', 'Weight', 'Height', 'Barbell Shoulder Shrug',
];

const normalizeExerciseName = (name) => name.trim().toLowerCase();
const exerciseNameMap = new Map(EXERCISE_NAMES.map((name) => [normalizeExerciseName(name), name]));

function canonicalExerciseName(name) {
  if (typeof name !== 'string') return null;
  return exerciseNameMap.get(normalizeExerciseName(name)) || null;
}

function searchExerciseNames(query, limit = 10) {
  const clean = typeof query === 'string' ? query.trim().toLowerCase() : '';
  const matches = clean
    ? EXERCISE_NAMES.filter((name) => name.toLowerCase().includes(clean))
    : EXERCISE_NAMES;
  return matches.slice(0, Math.min(25, Math.max(1, limit)));
}

module.exports = { EXERCISE_NAMES, canonicalExerciseName, searchExerciseNames };
