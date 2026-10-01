/** Demo accounts and student profiles (docs/seed-data.md). All demo users share one password. */

export const DEMO_PASSWORD = 'skillbridge';

export interface SeedProfile {
  readonly headline: string;
  readonly location: string;
  readonly about: string;
  readonly university: string;
  readonly degree: string;
  readonly studyStartYear: number | null;
  readonly studyEndYear: number | null;
  readonly gpa: number | null;
  readonly skills: readonly string[];
  readonly avatarUrl: string | null;
  readonly portfolioUrl: string;
  readonly githubUrl: string;
}

export interface SeedUser {
  readonly key: string;
  readonly email: string;
  readonly fullName: string;
  readonly role: 'student' | 'company';
  /** users.avatar_url — used for company users; students keep their avatar on the profile. */
  readonly avatarUrl: string | null;
  readonly createdAt: string;
  /** Present for students only. */
  readonly profile: SeedProfile | null;
}

const SARAH: SeedUser = {
  key: 'sarah',
  email: 'company@skillbridge.dev',
  fullName: 'Sarah Chen',
  role: 'company',
  avatarUrl: '/images/avatars/sarah.png',
  createdAt: '2026-05-04T08:00:00.000Z',
  profile: null,
};

const AMIR: SeedUser = {
  key: 'amir',
  email: 'student@skillbridge.dev',
  fullName: 'Amir Zhanseitov',
  role: 'student',
  avatarUrl: null,
  createdAt: '2026-05-12T08:00:00.000Z',
  profile: {
    headline: 'Information Systems Student',
    location: 'Almaty, Kazakhstan',
    about:
      'I am a 3rd-year Information Systems student passionate about backend development, API design, and data-driven solutions. I enjoy translating business rules into scalable code and robust databases. Currently seeking hands-on micro-projects to tackle real-world industry challenges and expand my verifiable skills portfolio.',
    university: 'Kazakh-British Technical University',
    degree: 'Bachelor of Information Systems',
    studyStartYear: 2023,
    studyEndYear: 2027,
    gpa: 3.7,
    skills: ['Python', 'FastAPI', 'PostgreSQL', 'Git', 'Figma', 'Docker', 'REST APIs', 'SQLAlchemy'],
    avatarUrl: '/images/avatars/amir.png',
    portfolioUrl: '',
    githubUrl: '',
  },
};

const ALEX: SeedUser = {
  key: 'alex',
  email: 'alex@skillbridge.dev',
  fullName: 'Alex Mercer',
  role: 'student',
  avatarUrl: null,
  createdAt: '2026-05-14T08:00:00.000Z',
  profile: {
    headline: 'Computer Science & Design Student',
    location: 'Stanford, CA',
    about:
      'Full-stack designer and engineer with a passion for web developer tools and intuitive user experiences. Hand-on experience completing micro-projects for Brex, Webflow, and Supabase.',
    university: 'Stanford University',
    degree: 'B.S. Computer Science & Design',
    studyStartYear: 2022,
    studyEndYear: 2026,
    gpa: 3.85,
    skills: ['React', 'TypeScript', 'D3.js', 'Figma', 'Node.js'],
    avatarUrl: '/images/avatars/alex.png',
    portfolioUrl: '',
    githubUrl: '',
  },
};

function namedStudent(key: string, fullName: string, createdAt: string, profile: Partial<SeedProfile>): SeedUser {
  return {
    key,
    email: `${key}@skillbridge.dev`,
    fullName,
    role: 'student',
    avatarUrl: null,
    createdAt,
    profile: {
      headline: '',
      location: '',
      about: '',
      university: '',
      degree: '',
      studyStartYear: 2023,
      studyEndYear: 2027,
      gpa: null,
      skills: [],
      avatarUrl: null,
      portfolioUrl: '',
      githubUrl: '',
      ...profile,
    },
  };
}

const JOHNATHAN = namedStudent('johnathan', 'Johnathan Higgins', '2026-06-02T08:00:00.000Z', {
  headline: 'Cognitive Science & UX Student',
  location: 'Berkeley, CA',
  about: 'UX-focused cognitive science student who loves turning user research into clean, testable interfaces.',
  university: 'UC Berkeley',
  degree: 'B.A. Cognitive Science',
  skills: ['Figma', 'User Research', 'Tailwind'],
});

const EMILY = namedStudent('emily', 'Emily Zhao', '2026-06-03T08:00:00.000Z', {
  headline: 'Computer Science Student',
  location: 'Atlanta, GA',
  about: 'Full-stack developer who enjoys automating busy work and building tools that teams actually use.',
  university: 'Georgia Tech',
  degree: 'B.S. Computer Science',
  skills: ['React', 'TypeScript', 'Node.js'],
});

type GeneratedStudent = readonly [
  fullName: string,
  university: string,
  degree: string,
  headline: string,
  location: string,
  skills: readonly string[],
];

/** Fixed list (no randomness) of students who fill the Stripe applicant pools. */
const GENERATED: readonly GeneratedStudent[] = [
  ['Liam Carter', 'MIT', 'B.S. Computer Science and Design', 'Product Design & CS Student', 'Cambridge, MA', ['Figma', 'User Research', 'Prototyping', 'React']],
  ['Sofia Martinez', 'NYU', 'B.F.A. Integrated Design & Media', 'Interaction Design Student', 'New York, NY', ['Figma', 'Mobile UI', 'Usability Testing']],
  ['Noah Kim', 'University of Toronto', 'B.Sc. Computer Science', 'Computer Science Student', 'Toronto, Canada', ['Figma', 'Interactive Prototyping', 'Swift']],
  ['Hannah Weber', 'TU Munich', 'B.Sc. Informatics', 'Informatics Student', 'Munich, Germany', ['User Testing', 'Figma', 'Design Systems']],
  ['Dias Nurlanov', 'KBTU', 'Bachelor of Information Systems', 'Information Systems Student', 'Almaty, Kazakhstan', ['Figma', 'Mobile UI', 'Flutter', 'UX Writing']],
  ['Aruzhan Sadykova', 'Nazarbayev University', 'B.Sc. Computer Science', 'Computer Science Student', 'Astana, Kazakhstan', ['User Research', 'Figma', 'Accessibility']],
  ['Oliver Bennett', 'UCL', 'B.Sc. Computer Science', 'HCI & Computer Science Student', 'London, UK', ['Prototyping', 'User Testing', 'Framer']],
  ['Priya Sharma', 'Carnegie Mellon University', 'B.S. Human-Computer Interaction', 'HCI Student', 'Pittsburgh, PA', ['User Research', 'Interactive Prototyping', 'Figma', 'Data Analysis']],
  ['Ethan Walker', 'University of Waterloo', 'Bachelor of Computer Science', 'Computer Science Student', 'Waterloo, Canada', ['Figma', 'React', 'Mobile UI']],
  ['Amara Okafor', 'Imperial College London', 'MEng Design Engineering', 'Design Engineering Student', 'London, UK', ['Prototyping', 'User Testing', 'Sketch']],
  ['Mateo Rossi', 'Politecnico di Milano', 'B.Sc. Communication Design', 'Communication Design Student', 'Milan, Italy', ['Figma', 'Visual Design', 'Mobile UI']],
  ['Chloe Dubois', 'ETH Zurich', 'B.Sc. Computer Science', 'Computer Science Student', 'Zurich, Switzerland', ['User Testing', 'Figma', 'Python']],
  ['Yerlan Abenov', 'Nazarbayev University', 'B.Sc. Computer Science', 'Computer Science Student', 'Astana, Kazakhstan', ['Figma', 'Interactive Prototyping', 'JavaScript']],
  ['Isabella Silva', 'University of São Paulo', 'Bachelor of Design', 'Design Student', 'São Paulo, Brazil', ['Figma', 'Illustration', 'Mobile UI']],
  ['Daniel Park', 'KAIST', 'B.S. Industrial Design', 'Industrial Design Student', 'Daejeon, South Korea', ['Prototyping', 'User Research', 'Blender']],
  ['Zara Ahmed', 'University of Michigan', 'B.S. Information', 'Information Science Student', 'Ann Arbor, MI', ['User Research', 'Usability Testing', 'Figma']],
  ['Jonas Becker', 'TU Munich', 'B.Sc. Management and Technology', 'Management & Technology Student', 'Munich, Germany', ['Zapier', 'Process Mapping', 'Excel']],
  ['Madina Karimova', 'KBTU', 'Bachelor of Business Informatics', 'Business Informatics Student', 'Almaty, Kazakhstan', ['Customer Success', 'Notion', 'Zapier']],
  ['Lucas Moreau', 'University of Amsterdam', 'B.Sc. Business Analytics', 'Business Analytics Student', 'Amsterdam, Netherlands', ['Process Mapping', 'Airtable', 'Customer Success']],
  ['Mei Tanaka', 'University of Tokyo', 'B.Eng. Information Science', 'Information Science Student', 'Tokyo, Japan', ['Figma', 'User Testing', 'Swift']],
];

/** Key of the n-th generated student (1-based), e.g. "student07". */
export function generatedStudentKey(n: number): string {
  return `student${String(n).padStart(2, '0')}`;
}

function toGeneratedUser([fullName, university, degree, headline, location, skills]: GeneratedStudent, index: number): SeedUser {
  const n = index + 1;
  const startYear = 2022 + (index % 3);
  return {
    key: generatedStudentKey(n),
    email: `${generatedStudentKey(n)}@skillbridge.dev`,
    fullName,
    role: 'student',
    avatarUrl: null,
    createdAt: `2026-06-${String(4 + n).padStart(2, '0')}T08:00:00.000Z`,
    profile: {
      headline,
      location,
      about: `I study ${degree} at ${university} and enjoy solving real product problems with ${skills[0]} and ${skills[1]}.`,
      university,
      degree,
      studyStartYear: startYear,
      studyEndYear: startYear + 4,
      gpa: Math.round((3.3 + (index % 7) * 0.1) * 100) / 100,
      skills,
      avatarUrl: null,
      portfolioUrl: '',
      githubUrl: '',
    },
  };
}

export const USERS: readonly SeedUser[] = [SARAH, AMIR, ALEX, JOHNATHAN, EMILY, ...GENERATED.map(toGeneratedUser)];
