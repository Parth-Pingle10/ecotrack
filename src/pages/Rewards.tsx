import { useState, useEffect } from "react";
import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Trophy, Target, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

interface Goal {
  id: number;
  title: string;
  target_value: number;
  progress: number;
  completed: number | boolean; // MySQL returns 0/1, not true/false
  claimed?: number | boolean;
  deadline?: string;
}

const Rewards = () => {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchGoals = async () => {
    const token = localStorage.getItem("token");
    if (!token) return;

    try {
      const res = await fetch("http://localhost:4000/api/goals/progress", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        // Only show unclaimed goals
        const unclaimedGoals = (data.goals || []).filter(
          (g: Goal) => !g.claimed
        );
        setGoals(unclaimedGoals);
      }
    } catch (err) {
      console.error("Failed to fetch goals:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGoals();
  }, []);

  const handleClaim = async (goalId: number, goalTitle: string) => {
    const token = localStorage.getItem("token");
    if (!token) {
      toast.error("Please login first");
      return;
    }

    console.log(`🎯 Attempting to claim goal ${goalId}: "${goalTitle}"`);

    try {
      // Mark goal as claimed and add reward
      const url = `http://localhost:4000/api/goals/${goalId}/claim`;
      console.log(`📡 POST ${url}`);

      const res = await fetch(url, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });

      console.log(`📥 Response status: ${res.status}`);
      const data = await res.json();
      console.log(`📦 Response data:`, data);

      if (res.ok) {
        toast.success(`🎉 Goal "${goalTitle}" completed! +${data.coins_earned} coins earned!`);
        fetchGoals(); // Refresh to remove claimed goal
        // Trigger coin meter refresh by dispatching custom event
        window.dispatchEvent(new Event('coinsUpdated'));
      } else {
        console.error(`❌ Claim failed:`, data);
        toast.error(data.error || "Failed to claim reward");
      }
    } catch (err) {
      console.error("❌ Claim error:", err);
      toast.error("Something went wrong. Check console for details.");
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container py-8 animate-fade-in max-w-4xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Missions & Rewards</h1>
          <p className="text-muted-foreground">
            Complete your goals to earn coins!
          </p>
        </div>

        {loading ? (
          <p className="text-center text-muted-foreground py-8">Loading missions...</p>
        ) : goals.length === 0 ? (
          <Card>
            <CardContent className="pt-6 text-center">
              <Trophy className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-xl font-bold mb-2">No Missions Yet</h3>
              <p className="text-muted-foreground">
                Create goals in the Goals page to see them here as missions!
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6">
            {goals.map((goal, index) => {
              const progressPercent = Math.min(
                (goal.progress / goal.target_value) * 100,
                100
              );

              return (
                <Card
                  key={goal.id}
                  className={`transition-smooth animate-fade-in ${goal.completed ? "border-green-500 border-2" : ""
                    }`}
                  style={{ animationDelay: `${index * 0.1}s` }}
                >
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Target className="h-6 w-6 text-primary" />
                        <div>
                          <div className="flex items-center gap-2">
                            {goal.title}
                            {goal.completed && (
                              <Badge className="bg-green-600">
                                <CheckCircle2 className="h-3 w-3 mr-1" />
                                Completed
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground font-normal mt-1">
                            Keep emissions under {goal.target_value}kg CO₂
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="flex items-center gap-1 text-yellow-600 font-bold">
                          <Trophy className="h-5 w-5" />
                          100
                        </div>
                        <p className="text-xs text-muted-foreground">coins</p>
                      </div>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Progress</span>
                        <span className="font-medium">
                          {Number(goal.progress || 0).toFixed(1)} / {goal.target_value} kg CO₂
                        </span>
                      </div>
                      <Progress value={progressPercent} className="h-3" />
                      <p className="text-sm text-muted-foreground">
                        {progressPercent.toFixed(0)}% complete
                      </p>
                    </div>

                    {(goal.completed === true || goal.completed === 1) && (
                      <Button
                        onClick={() => handleClaim(goal.id, goal.title)}
                        className="w-full eco-gradient"
                        size="lg"
                      >
                        <Trophy className="h-5 w-5 mr-2" />
                        Claim 100 Coins
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        <Card className="mt-8 eco-gradient">
          <CardContent className="pt-6">
            <div className="text-center text-white">
              <Trophy className="h-16 w-16 mx-auto mb-4 animate-glow" />
              <h3 className="text-2xl font-bold mb-2">Keep Going!</h3>
              <p className="text-white/90">
                Create goals and complete them to earn coins!
              </p>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default Rewards;
