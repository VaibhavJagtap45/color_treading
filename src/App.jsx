import { AuthProvider, useAuth } from "./context/AuthContext";
import AuthScreen from "./components/AuthScreen";
import GameScreen from "./components/GameScreen";

function Gate() {
  const { user, loading } = useAuth();
  if (loading) return <div className="screen-loading">Loading…</div>;
  return user ? <GameScreen /> : <AuthScreen />;
}

export default function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  );
}
