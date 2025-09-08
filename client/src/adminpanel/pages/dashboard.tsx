import { useAuth } from "@/hooks/use-auth";
import { AdminLayout } from "@/adminpanel/components/admin-layout";
import { Card, CardContent } from "@/components/ui/card";
import { Users, Activity, Heart, Server, User, CheckCircle, AlertTriangle } from "lucide-react";

export default function DashboardPage() {
  const { user } = useAuth();

  const stats = [
    {
      title: "Total Users",
      value: "1,234",
      icon: Users,
      iconBg: "bg-accent/10",
      iconColor: "text-accent",
    },
    {
      title: "Active Sessions",
      value: "89",
      icon: Activity,
      iconBg: "bg-green-100",
      iconColor: "text-green-600",
    },
    {
      title: "System Health",
      value: "98%",
      valueColor: "text-green-600",
      icon: Heart,
      iconBg: "bg-green-100",
      iconColor: "text-green-600",
    },
    {
      title: "Server Load",
      value: "23%",
      icon: Server,
      iconBg: "bg-blue-100",
      iconColor: "text-blue-600",
    },
  ];

  const recentActivities = [
    {
      icon: User,
      iconBg: "bg-accent/10",
      iconColor: "text-accent",
      title: "New user registered",
      timestamp: "2 minutes ago",
    },
    {
      icon: CheckCircle,
      iconBg: "bg-green-100",
      iconColor: "text-green-600",
      title: "System backup completed",
      timestamp: "5 minutes ago",
    },
    {
      icon: AlertTriangle,
      iconBg: "bg-yellow-100",
      iconColor: "text-yellow-600",
      title: "Security scan detected anomaly",
      timestamp: "15 minutes ago",
    },
  ];

  const systemStatus = [
    { name: "Database", status: "Online", color: "bg-green-500" },
    { name: "API Services", status: "Online", color: "bg-green-500" },
    { name: "File Storage", status: "Degraded", color: "bg-yellow-500" },
    { name: "Email Service", status: "Online", color: "bg-green-500" },
  ];

  return (
    <AdminLayout>
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {stats.map((stat, index) => (
          <Card key={index} className="hover:shadow-md transition-shadow duration-200">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground" data-testid={`stat-title-${index}`}>
                    {stat.title}
                  </p>
                  <p 
                    className={`text-2xl font-bold ${stat.valueColor || 'text-foreground'}`}
                    data-testid={`stat-value-${index}`}
                  >
                    {stat.value}
                  </p>
                </div>
                <div className={`w-12 h-12 ${stat.iconBg} rounded-lg flex items-center justify-center`}>
                  <stat.icon className={`${stat.iconColor} text-xl`} />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Content Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Activity */}
        <Card>
          <CardContent className="p-6">
            <h3 className="text-lg font-semibold text-foreground mb-4">Recent Activity</h3>
            <div className="space-y-4">
              {recentActivities.map((activity, index) => (
                <div key={index} className="flex items-center space-x-3" data-testid={`activity-${index}`}>
                  <div className={`w-8 h-8 ${activity.iconBg} rounded-full flex items-center justify-center`}>
                    <activity.icon className={`${activity.iconColor} text-sm`} />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm text-foreground">{activity.title}</p>
                    <p className="text-xs text-muted-foreground">{activity.timestamp}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* System Status */}
        <Card>
          <CardContent className="p-6">
            <h3 className="text-lg font-semibold text-foreground mb-4">System Status</h3>
            <div className="space-y-4">
              {systemStatus.map((system, index) => (
                <div key={index} className="flex items-center justify-between" data-testid={`system-${index}`}>
                  <div className="flex items-center space-x-3">
                    <div className={`w-3 h-3 ${system.color} rounded-full`}></div>
                    <span className="text-sm text-foreground">{system.name}</span>
                  </div>
                  <span 
                    className={`text-sm font-medium ${
                      system.status === 'Online' 
                        ? 'text-green-600' 
                        : system.status === 'Degraded' 
                        ? 'text-yellow-600' 
                        : 'text-red-600'
                    }`}
                  >
                    {system.status}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
