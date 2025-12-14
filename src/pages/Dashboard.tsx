import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import Navbar from "@/components/Navbar";
import StatCard from "@/components/StatCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Leaf, Target, TrendingDown, Lightbulb } from "lucide-react";

const Dashboard = () => {
  const [activities, setActivities] = useState<any[]>([]);
  const [user, setUser] = useState<{ name: string } | null>(null);
  const [stats, setStats] = useState({ month_total: 0 });
  const [goalProgress, setGoalProgress] = useState(0);
  const [recommendation, setRecommendation] = useState<string | null>(null);

  const fetchDashboardData = async () => {
    const token = localStorage.getItem("token");
    if (!token) return;

    try {
      // 1. Fetch User Profile
      const userRes = await fetch("http://localhost:4000/api/users/profile", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (userRes.ok) {
        const userData = await userRes.json();
        setUser(userData);
      }

      // 2. Fetch Dashboard Activities (Recent 3 pinned)
      const activityRes = await fetch("http://localhost:4000/api/activities/recent", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (activityRes.ok) {
        const activityData = await activityRes.json();
        console.log("📌 Dashboard activities fetched:", activityData);
        setActivities(activityData);
      } else {
        console.error("❌ Failed to fetch activities:", activityRes.status);
      }

      // 3. Fetch Stats (Total Emissions for Month)
      const statsRes = await fetch("http://localhost:4000/api/stats", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setStats(statsData);
      }

      // 4. Fetch Goals Progress
      const goalsRes = await fetch("http://localhost:4000/api/goals/progress", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (goalsRes.ok) {
        const goalsData = await goalsRes.json();
        // Calculate average progress of active goals
        const goals = goalsData.goals || [];
        if (goals.length > 0) {
          const totalProgress = goals.reduce((acc: number, goal: any) => {
            const percent = Math.min((goal.progress / goal.target_value) * 100, 100);
            return acc + percent;
          }, 0);
          setGoalProgress(Math.round(totalProgress / goals.length));
        } else {
          setGoalProgress(0);
        }
      }

      // 5. Fetch Latest Recommendation
      const recRes = await fetch("http://localhost:4000/api/recommendations", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (recRes.ok) {
        const recData = await recRes.json();
        if (recData.length > 0) {
          setRecommendation(recData[0].suggestion);
        }
      }

    } catch (err) {
      console.error("Failed to fetch dashboard data", err);
    }
  };

  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    if (storedUser) {
      setUser(JSON.parse(storedUser));
    }
    fetchDashboardData();
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground transition-colors duration-300">
      <Navbar />
      <main className="container py-8 animate-fade-in">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2 text-primary">
            Welcome back, {user?.name?.split(' ')[0] || "Eco-Warrior"}
          </h1>
          <p className="text-muted-foreground">Here's your carbon footprint overview</p>
        </div>

        <div className="grid gap-6 md:grid-cols-3 mb-8">
          <StatCard
            title="Total Emissions"
            value={`${Number(stats.month_total).toFixed(1)} kg`}
            icon={<Leaf className="h-5 w-5" />}
            subtitle="CO₂e this month"
          />
          <StatCard
            title="Avg Goal Progress"
            value={`${goalProgress}%`}
            icon={<Target className="h-5 w-5" />}
            subtitle="Across active goals"
          />
          <StatCard
            title="Reduction Potential"
            value="8.5 kg" // This could be calculated from AI recommendations later
            icon={<TrendingDown className="h-5 w-5" />}
            subtitle="Based on recommendations"
          />
        </div>

        <div className="grid gap-6 md:grid-cols-2 mb-8">
          <Card className="transition-smooth">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Plus className="h-5 w-5 text-primary" />
                Quick Actions
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Link to="/activity">
                <Button className="w-full eco-gradient justify-start" size="lg">
                  <Plus className="h-5 w-5 mr-2" />
                  Log New Activity
                </Button>
              </Link>
              <Link to="/recommendations">
                <Button variant="outline" className="w-full justify-start" size="lg">
                  <Lightbulb className="h-5 w-5 mr-2" />
                  View Recommendations
                </Button>
              </Link>
            </CardContent>
          </Card>

          <Card className="transition-smooth">
            <CardHeader>
              <CardTitle>Latest Recommendation</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-start gap-3 p-4 bg-muted rounded-lg">
                <span className="text-2xl">💡</span>
                <div>
                  <p className="font-medium">
                    {recommendation ?
                      (recommendation.length > 100 ? recommendation.substring(0, 100) + "..." : recommendation)
                      : "Check back later for personalized tips!"}
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {recommendation ? "Based on your recent activity" : "Start logging to get tips"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Recent Activities (Dashboard Pinned)</CardTitle>
          </CardHeader>
          <CardContent>
            {activities.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                No activities added to dashboard yet.
              </p>
            ) : (
              <div className="space-y-3">
                {activities.map((activity) => (
                  <div
                    key={activity.id}
                    className="flex items-center justify-between p-4 bg-muted rounded-lg transition-smooth"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">
                        {activity.type === "Car Travel" && "🚗"}
                        {activity.type === "Electricity Usage" && "⚡"}
                        {activity.type === "Food Consumption" && "🍔"}
                        {activity.type === "Flight Travel" && "✈️"}
                        {activity.type === "Bike/Walk" && "🚲"}
                      </span>
                      <div>
                        <p className="font-medium">{activity.type}</p>
                        <p className="text-sm text-muted-foreground">{new Date(activity.date).toLocaleDateString()}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-primary">{Number(activity.carbon_emission).toFixed(2)} kg</p>
                      <p className="text-xs text-muted-foreground">CO₂e</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default Dashboard;
