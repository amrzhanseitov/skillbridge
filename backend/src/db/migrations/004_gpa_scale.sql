-- GPA is stored on a 4.0 scale (the API already enforces 0–4); make the database agree.
ALTER TABLE student_profiles DROP CONSTRAINT IF EXISTS student_profiles_gpa_check;
ALTER TABLE student_profiles ADD CONSTRAINT student_profiles_gpa_check CHECK (gpa >= 0 AND gpa <= 4);
