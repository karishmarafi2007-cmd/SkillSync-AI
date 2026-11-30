export const inMemoryStore = {
  users: [],
  skills: [],
  resumes: [],
  assessments: [],
  quizSessions: [],
  certificates: [],
  recommendations: [],
  learningProgress: [],
  studyPlans: [],
  interviewSessions: [],
  portfolios: [],
  courses: [
    {
      id: 'course-web',
      name: 'Modern Web Development Bootcamp',
      description: 'Build responsive front-end interfaces with HTML, CSS, JavaScript, and React.',
      relatedSkills: ['HTML', 'CSS', 'JavaScript', 'React.js'],
      resourceUrl: 'https://developer.mozilla.org/en-US/',
    },
    {
      id: 'course-python',
      name: 'Python for Data and Automation',
      description: 'Learn Python fundamentals, automation, and data handling for real-world workflows.',
      relatedSkills: ['Python', 'Data Analysis', 'Automation'],
      resourceUrl: 'https://www.python.org/',
    },
    {
      id: 'course-ds',
      name: 'Data Structures and Algorithms',
      description: 'Strengthen problem solving and algorithmic thinking required for technical interviews.',
      relatedSkills: ['C Programming', 'Algorithms', 'Problem Solving'],
      resourceUrl: 'https://www.geeksforgeeks.org/',
    },
  ],
};

export const createId = (prefix = 'id') => `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
