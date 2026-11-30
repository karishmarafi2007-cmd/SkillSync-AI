const recentPageLabels = {
  '/dashboard': 'Dashboard',
  '/assessment': 'Assessments',
  '/careers': 'Career paths',
  '/learning': 'Learning roadmap',
  '/study-planner': 'Study planner',
  '/flashcards': 'AI flashcards',
  '/jobs': 'Career opportunities',
  '/resume': 'Resume analysis',
  '/interview': 'Mock interview',
  '/chat': 'Career assistant',
  '/portfolio': 'Portfolio',
  '/skills': 'My skills',
  '/profile': 'Profile',
  '/categories': 'Categories',
};

const storageKey = 'skillsync-recent-pages';
const changeEvent = 'skillsync:recent-pages-change';

export const getRecentPages = () => {
  const paths = localStorage.getItem(storageKey)?.split('|') || [];
  return paths
    .filter((path) => recentPageLabels[path])
    .map((path) => ({ path, label: recentPageLabels[path] }))
    .slice(0, 5);
};

export const trackRecentPage = (path) => {
  if (!recentPageLabels[path]) return;
  const paths = [path, ...getRecentPages().map((page) => page.path).filter((pagePath) => pagePath !== path)].slice(0, 5);
  localStorage.setItem(storageKey, paths.join('|'));
  window.dispatchEvent(new Event(changeEvent));
};

export const recentPagesChangeEvent = changeEvent;
