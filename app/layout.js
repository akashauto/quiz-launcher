export const metadata = { title: "Quiz Launcher" };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#14213d", color: "#ffffff" }}>
        {children}
      </body>
    </html>
  );
}
