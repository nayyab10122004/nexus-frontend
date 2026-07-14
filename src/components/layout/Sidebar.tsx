import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  Home,
  Building2,
  CircleDollarSign,
  Users,
  MessageCircle,
  Bell,
  FileText,
  Settings,
  HelpCircle,
  Calendar,
  Video,
  List,
  UserPlus,
} from 'lucide-react';

const Sidebar: React.FC = () => {
  const { user } = useAuth();

  if (!user) return null;

  const entrepreneurItems = [
    { to: '/dashboard/entrepreneur', icon: <Home size={20} />, text: 'Dashboard' },
    { to: '/profile/entrepreneur/' + user.id, icon: <Building2 size={20} />, text: 'My Startup' },
    { to: '/investors', icon: <CircleDollarSign size={20} />, text: 'Find Investors' },
    { to: '/messages', icon: <MessageCircle size={20} />, text: 'Messages' },
    { to: '/notifications', icon: <Bell size={20} />, text: 'Notifications' },
    { to: '/documents', icon: <FileText size={20} />, text: 'Documents' },
    { to: '/schedule-meeting', icon: <Calendar size={20} />, text: 'Schedule Meeting' },
    { to: '/meetings', icon: <List size={20} />, text: 'My Meetings' },
    { to: '/video-call', icon: <Video size={20} />, text: 'Video Call' },
    { to: '/users', icon: <Users size={20} />, text: 'Find Users' },
  ];

  const investorItems = [
    { to: '/dashboard/investor', icon: <Home size={20} />, text: 'Dashboard' },
    { to: '/profile/investor/' + user.id, icon: <CircleDollarSign size={20} />, text: 'My Portfolio' },
    { to: '/entrepreneurs', icon: <Users size={20} />, text: 'Find Startups' },
    { to: '/messages', icon: <MessageCircle size={20} />, text: 'Messages' },
    { to: '/notifications', icon: <Bell size={20} />, text: 'Notifications' },
    { to: '/deals', icon: <FileText size={20} />, text: 'Deals' },
    { to: '/documents', icon: <FileText size={20} />, text: 'Documents' },
    { to: '/schedule-meeting', icon: <Calendar size={20} />, text: 'Schedule Meeting' },
    { to: '/meetings', icon: <List size={20} />, text: 'My Meetings' },
    { to: '/video-call', icon: <Video size={20} />, text: 'Video Call' },
    { to: '/users', icon: <UserPlus size={20} />, text: 'Find Users' },
  ];

  const items = user.role === 'investor' ? investorItems : entrepreneurItems;

  return (
    <aside className="w-64 bg-white border-r border-gray-200 overflow-y-auto hidden md:block">
      <div className="p-4 text-gray-900 font-semibold">Nexus</div>
      <nav className="px-2 pb-4">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-md text-sm mb-1 transition-colors ${
                isActive ? 'bg-primary-100 text-primary-700' : 'text-gray-700 hover:bg-gray-100'
              }`
            }
          >
            <span className="text-gray-800">{item.icon}</span>
            <span>{item.text}</span>
          </NavLink>
        ))}
      </nav>

      <div className="px-4 pb-6">
        <div className="text-xs text-gray-500">Account</div>
        <div className="mt-2 flex items-center gap-2 text-sm text-gray-700">
          <Settings size={16} />
          <NavLink
            to="/settings"
            className={({ isActive }) => (isActive ? 'text-primary-700' : 'text-gray-700')}
          >
            Settings
          </NavLink>
        </div>

        <div className="mt-2 flex items-center gap-2 text-sm text-gray-700">
          <HelpCircle size={16} />
          <NavLink
            to="/help"
            className={({ isActive }) => (isActive ? 'text-primary-700' : 'text-gray-700')}
          >
            Help
          </NavLink>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;

