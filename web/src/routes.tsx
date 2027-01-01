import type { RouteObject } from 'react-router';
import { CalendarPage } from './admin/CalendarPage.tsx';
import { MyAppointmentsPage } from './appointments/MyAppointmentsPage.tsx';
import { BookedPage } from './booking/BookedPage.tsx';
import { BookingPage } from './booking/BookingPage.tsx';
import { DoctorDayPage } from './doctor/DoctorDayPage.tsx';
import { Layout } from './layout/Layout.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';
import { RegisterPage } from './pages/RegisterPage.tsx';

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'book', element: <BookingPage /> },
      { path: 'booked', element: <BookedPage /> },
      { path: 'appointments', element: <MyAppointmentsPage /> },
      { path: 'my-day', element: <DoctorDayPage /> },
      { path: 'calendar', element: <CalendarPage /> },
      { path: 'login', element: <LoginPage /> },
      { path: 'register', element: <RegisterPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
