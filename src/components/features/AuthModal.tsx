import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Modal } from '@/components/common/Page';
import LoginForm from './LoginForm';

const AuthModal: React.FC = () => {
  const { showAuthModal, closeAuth } = useAuth();
  return <Modal open={showAuthModal} onClose={closeAuth} title="Sign in to continue"><LoginForm onLeave={closeAuth} /><p className="mt-5 text-center text-sm text-umurage-muted">New here? <Link to="/register" onClick={closeAuth} className="font-semibold text-umurage-gold hover:underline">Create an account</Link></p></Modal>;
};
export default AuthModal;
