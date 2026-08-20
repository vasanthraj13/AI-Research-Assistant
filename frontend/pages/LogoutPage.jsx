import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

function LogoutPage({ onStatus, onAuthSuccess }) {
  const navigate = useNavigate();

  useEffect(() => {
    onAuthSuccess(null);
    onStatus('You have been signed out.');
    navigate('/login');
  }, [navigate, onStatus, onAuthSuccess]);

  return null;
}

export default LogoutPage;
