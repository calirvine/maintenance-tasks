import { Toaster } from "@ts-maintenance-tasks/nextjs";

export default function MaintenanceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto py-8">
        {children}
      </div>
      <Toaster />
    </div>
  );
}
