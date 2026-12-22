import './globals.css';
import { Inter } from 'next/font/google';
import { AuthProvider } from '@/context/AuthContext';
import Navbar from '@/components/Navbar';
import AuthGate from '@/components/AuthGate';
import { Toaster } from 'react-hot-toast';

const inter = Inter({ subsets: ['latin'] });

export const metadata = {
  title: 'SkillSync - Student Collaboration Platform',
  description: 'Find teammates, join projects and share skills with fellow students.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.className} bg-gray-900 text-white antialiased`}>
        <AuthProvider>
          <Navbar />
          <main className="min-h-screen pt-16"><AuthGate>{children}</AuthGate></main>
          <Toaster position="top-right" toastOptions={{ style: { background: '#1f2937', color: '#fff' } }} />
        </AuthProvider>
      </body>
    </html>
  );
}
