import {
  BookOpenCheck, BriefcaseBusiness, Code2, FlaskConical, HeartPulse,
  MessageCircle, Palette, PieChart, Shapes, Wrench,
} from 'lucide-react';

const learningCategories = [
  { id: 'technology', label: 'Technology and IT', icon: Code2, description: 'Build practical digital and technical skills.', domains: ['Technology and IT'] },
  { id: 'commerce', label: 'Commerce and Finance', icon: PieChart, description: 'Explore business, accounting, and financial skills.', domains: ['Commerce and Finance'] },
  { id: 'science', label: 'Science', icon: FlaskConical, description: 'Practice scientific thinking and research skills.', domains: ['Science and Research'] },
  { id: 'arts', label: 'Arts and Humanities', icon: BookOpenCheck, description: 'Develop research, language, and interpretation skills.', domains: ['Arts and Humanities'] },
  { id: 'healthcare', label: 'Healthcare', icon: HeartPulse, description: 'Explore healthcare foundations and communication.', domains: ['Healthcare'] },
  { id: 'engineering', label: 'Engineering', icon: Wrench, description: 'Strengthen engineering and technical problem solving.', domains: ['Engineering and Architecture'] },
  { id: 'management', label: 'Management', icon: BriefcaseBusiness, description: 'Practice planning, leadership, and business skills.', domains: ['Business and Management', 'Hospitality and Tourism'] },
  { id: 'education', label: 'Education', icon: BookOpenCheck, description: 'Build teaching and learning design skills.', domains: ['Education and Teaching'] },
  { id: 'creative', label: 'Creative Skills', icon: Palette, description: 'Explore creative thinking, design, and the arts.', domains: ['Design and Creative Arts'] },
  { id: 'communication', label: 'Communication', icon: MessageCircle, description: 'Practice clear writing, speaking, and collaboration.', domains: ['Media and Communication', 'Arts and Humanities', 'Education and Teaching'] },
  { id: 'aptitude', label: 'General Aptitude', icon: Shapes, description: 'Try numerical, verbal, and logical reasoning tests.', domains: ['Commerce and Finance', 'Business and Management', 'Science and Research', 'Engineering and Architecture'] },
];

export default learningCategories;
