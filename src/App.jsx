import { BrowserRouter } from 'react-router-dom';
import { AppProvider, GroupProvider, SyncProvider } from './context';
import { AppRouter } from './navigation';
import './App.css';

function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <GroupProvider>
          <SyncProvider>
            <AppRouter />
          </SyncProvider>
        </GroupProvider>
      </AppProvider>
    </BrowserRouter>
  );
}

export default App;
