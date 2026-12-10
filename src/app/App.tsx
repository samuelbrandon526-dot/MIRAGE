import { HashRouter } from 'react-router-dom';
import { BootProvider } from './providers/boot';
import { FeedbackProvider } from './providers/feedback';
import { useApplyTheme } from './providers/theme';
import { NotificationsBridge } from './providers/notifications';
import { AppRoutes } from './router';

function Themed() {
  useApplyTheme();
  return (
    <HashRouter>
      <NotificationsBridge />
      <AppRoutes />
    </HashRouter>
  );
}

export function App() {
  return (
    <BootProvider>
      <FeedbackProvider>
        <Themed />
      </FeedbackProvider>
    </BootProvider>
  );
}
