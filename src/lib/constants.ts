import type {
  DifficultyLevel,
  DurationMinutes,
  ExperienceLevel,
  InterviewRole,
  InterviewType,
  VoiceOption,
} from '../types/interview';

export const INTERVIEW_ROLES: InterviewRole[] = [
  '.NET Developer',
  'ASP.NET Core Developer',
  'C# Developer',
  'React Developer',
  'Full Stack Developer',
  'Azure Developer',
  'SQL Developer',
  'Software Engineer',
  'Custom role',
];

export const JOB_POSITION_TOPICS: Record<string, string[]> = {
  'Product Manager': [
    'Product strategy',
    'Roadmapping and prioritization',
    'User research',
    'Product analytics',
    'Metrics and experimentation',
    'Stakeholder management',
    'Go-to-market planning',
    'Product sense',
    'Trade-off decisions',
  ],
  'Software Engineer': [
    'OOPs',
    'Design patterns',
    'SOLID principles',
    'Microservices',
    'Layered architecture',
    'Async and await',
    'Multithreading',
    'SQL Server',
    'Web API',
  ],
  'Data Analyst': [
    'SQL and data modeling',
    'Data cleaning',
    'Statistical analysis',
    'Data visualization',
    'Dashboard design',
    'Business metrics',
    'Experiment analysis',
    'Communicating insights',
  ],
  'UX Designer': [
    'User research',
    'Interaction design',
    'Information architecture',
    'Prototyping',
    'Usability testing',
    'Accessibility',
    'Design systems',
    'Presenting design decisions',
  ],
  'Marketing Manager': [
    'Marketing strategy',
    'Audience segmentation',
    'Campaign planning',
    'Brand positioning',
    'Marketing analytics',
    'Budget allocation',
    'Go-to-market planning',
    'Cross-functional leadership',
  ],
};

export const JOB_POSITION_TITLES = Object.keys(JOB_POSITION_TOPICS);

export const EXPERIENCE_LEVELS: ExperienceLevel[] = [
  'Fresher',
  '1–2 years',
  '3–5 years',
  '5–8 years',
  '8+ years',
];

export const INTERVIEW_TYPES: InterviewType[] = [
  'Technical Interview',
  'HR Interview',
  'Managerial Interview',
  'Scenario-Based Interview',
  'Mixed Interview',
];

export const DIFFICULTY_LEVELS: DifficultyLevel[] = ['Easy', 'Medium', 'Hard'];

export const DURATION_OPTIONS: DurationMinutes[] = [5, 15, 30, 60];

export const ALL_INTERVIEW_TOPICS: string[] = [
  ...new Set(Object.values(JOB_POSITION_TOPICS).flat()),
  'C#',
  'OOPs',
  'Inheritance and polymorphism',
  'Interfaces and abstract classes',
  'IEnumerable and IEnumerator',
  'Collections and generics',
  'LINQ',
  'Exception handling',
  'Async and await',
  'Multithreading',
  'Dependency injection',
  'ASP.NET Core',
  'Web API',
  'Middleware',
  'Entity Framework Core',
  'SQL Server',
  'React.js',
  'Azure App Service',
  'Azure Key Vault',
  'Azure DevOps',
  'Azure Service Bus',
  'Application Insights',
  'KQL',
  'Microservices',
  'Design patterns',
  'Layered architecture',
  'Repository pattern',
  'SOLID principles',
];

export const DEFAULT_TOPICS_BY_ROLE: Record<InterviewRole, string[]> = {
  '.NET Developer': [
    'C#', 'OOPs', 'Inheritance and polymorphism', 'Interfaces and abstract classes',
    'IEnumerable and IEnumerator', 'Collections and generics', 'LINQ',
    'Exception handling', 'Async and await', 'Multithreading',
    'Dependency injection', 'SOLID principles', 'Design patterns', 'Repository pattern',
  ],
  'ASP.NET Core Developer': [
    'ASP.NET Core', 'Web API', 'Middleware', 'Dependency injection',
    'Entity Framework Core', 'Async and await', 'Exception handling',
    'Layered architecture', 'Repository pattern', 'SOLID principles',
  ],
  'C# Developer': [
    'C#', 'OOPs', 'Inheritance and polymorphism', 'Interfaces and abstract classes',
    'IEnumerable and IEnumerator', 'Collections and generics', 'LINQ',
    'Exception handling', 'Async and await', 'Multithreading', 'Design patterns', 'SOLID principles',
  ],
  'React Developer': [
    'React.js', 'Web API', 'Async and await', 'Exception handling', 'Design patterns', 'SOLID principles',
  ],
  'Full Stack Developer': [
    'C#', 'ASP.NET Core', 'Web API', 'Middleware', 'Entity Framework Core',
    'SQL Server', 'React.js', 'Dependency injection', 'Async and await',
    'Microservices', 'Layered architecture', 'Repository pattern', 'SOLID principles',
    'Azure App Service', 'Azure DevOps',
  ],
  'Azure Developer': [
    'Azure App Service', 'Azure Key Vault', 'Azure DevOps', 'Azure Service Bus',
    'Application Insights', 'KQL', 'Microservices', 'ASP.NET Core', 'Web API', 'Dependency injection',
  ],
  'SQL Developer': [
    'SQL Server', 'Entity Framework Core', 'LINQ', 'KQL', 'Layered architecture', 'Repository pattern',
  ],
  'Software Engineer': [
    'OOPs', 'Design patterns', 'SOLID principles', 'Microservices',
    'Layered architecture', 'Async and await', 'Multithreading', 'SQL Server', 'Web API',
  ],
  'Custom role': [
    'SOLID principles', 'Design patterns', 'Web API', 'Async and await', 'SQL Server',
  ],
};

export const FALLBACK_VOICES: VoiceOption[] = [
  { id: 'Zephyr', displayName: 'Zephyr', description: 'Warm, articulate, balanced interviewer tone', gender: 'neutral', languageCode: 'en-US' },
  { id: 'Kore', displayName: 'Kore', description: 'Calm, confident, clear executive cadence', gender: 'female', languageCode: 'en-US' },
  { id: 'Charon', displayName: 'Charon', description: 'Steady, thoughtful, senior technical tone', gender: 'male', languageCode: 'en-US' },
  { id: 'Puck', displayName: 'Puck', description: 'Energetic, approachable, conversational style', gender: 'male', languageCode: 'en-US' },
  { id: 'Aoede', displayName: 'Aoede', description: 'Bright, poised, expressive clarity', gender: 'female', languageCode: 'en-US' },
  { id: 'Orus', displayName: 'Orus', description: 'Grounded, measured, reassuring presence', gender: 'male', languageCode: 'en-US' },
];

export const MAX_TRANSCRIPT_ENTRIES = 150;
export const MAX_TRANSCRIPT_TEXT_LEN = 2500;
export const MAX_TOPICS = 30;
export const MAX_RESUME_SUMMARY_LEN = 1500;
export const MAX_ROLE_LEN = 100;
