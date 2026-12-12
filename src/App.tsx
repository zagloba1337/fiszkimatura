import { HashRouter, Route, Routes } from 'react-router-dom';
import { Home } from './screens/Home';
import { SubjectScreen } from './screens/SubjectScreen';
import { TopicScreen } from './screens/TopicScreen';
import { FeedScreen } from './screens/FeedScreen';
import { SessionScreen } from './screens/SessionScreen';
import { ReviewScreen } from './screens/ReviewScreen';
import { SprintScreen } from './screens/SprintScreen';
import { ProgressScreen } from './screens/ProgressScreen';
import { AccountScreen } from './screens/AccountScreen';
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
        <Route path="/review/:scope" element={<ReviewScreen />} />
        <Route path="/sprint/:scope" element={<SprintScreen />} />
        <Route path="/play/:mode/:scope" element={<SessionScreen />} />
        <Route path="/quiz/:scope" element={<SessionScreen fixedMode="quiz" />} />
        <Route path="/postep" element={<ProgressScreen />} />
        <Route path="/profil" element={<AccountScreen />} />
        <Route path="/konto" element={<AccountScreen />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </HashRouter>
  );
}
