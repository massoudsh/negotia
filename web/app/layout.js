import '@fontsource-variable/vazirmatn';
import './styles.css';

export const metadata = {
  title: 'Negotia — اجرای هوشمند تجارت خارجی',
  description: 'فضای کاری مذاکره، اسناد، بهای تمام‌شده و تأیید انسانی',
};

const themeBoot = `try{var t=localStorage.getItem('negotia-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }) {
  return (
    <html lang="fa" dir="rtl">
      <body>
        <script dangerouslySetInnerHTML={{ __html: themeBoot }} />
        {children}
      </body>
    </html>
  );
}
