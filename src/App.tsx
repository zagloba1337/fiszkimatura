import { HashRouter, Route, Routes } from 'react-router-dom';
import { Home } from './screens/Home';
import { SubjectScreen } from './screens/SubjectScreen';
import { TopicScreen } from './screens/TopicScreen';
import { FeedScreen } from './screens/FeedScreen';
import { QuizScreen } from './screens/QuizScreen';
import { NotFound } from './screens/NotFound';

// HashRouter: GitHub Pages nie obsługuje przepisywania ścieżek, a /#/… działa zawsze.
export function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/s/:subject" element={<SubjectScreen />} />
        <Route path="/t/:topicId" element={<TopicScreen />} />
        <Route path="/feed/:scope" element={<FeedScreen />} />
        <Route path="/quiz/:scope" element={<QuizScreen />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </HashRouter>
  );
}
