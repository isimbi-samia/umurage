import React from 'react';
import { Link } from 'react-router-dom';
import AuthLayout from '@/components/layout/AuthLayout';
import LoginForm from '@/components/features/LoginForm';
const Login = () => <AuthLayout title="Murakaza neza" text="Sign in to see what the community is sharing." foot={<>New here? <Link to="/register" className="font-semibold text-umurage-gold hover:underline">Create an account</Link></>}><LoginForm /></AuthLayout>;
export default Login;
