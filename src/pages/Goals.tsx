import { useState, useEffect } from "react";
import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Target, Plus, TrendingUp, History, Trash2, Edit } from "lucide-react";
import { toast } from "sonner";

interface Goal {
  id: number;
  title: string;
  target_value: number;
  progress: number;
  completed: number | boolean; // MySQL returns 0/1
  claimed?: number | boolean;
  deadline?: string;
}

interface Activity {
  id: number;
  type: string;
  carbon_emission: number;
  date: string;
}

const Goals = () => {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [newGoalName, setNewGoalName] = useState("");
  const [newGoalTarget, setNewGoalTarget] = useState("");
  const [open, setOpen] = useState(false);
  const [activities, setActivities] = useState<Activity[]>([]);

  // Edit state
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [editGoalName, setEditGoalName] = useState("");
  const [editGoalTarget, setEditGoalTarget] = useState("");

  const fetchData = async () => {
    const token = localStorage.getItem("token");
    if (!token) return;

    try {
      // Fetch Goals
      const goalsRes = await fetch("http://localhost:4000/api/goals/progress", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (goalsRes.ok) {
        const data = await goalsRes.json();
        // Filter out claimed goals (keep in database but hide from UI)
        const unclaimedGoals = (data.goals || []).filter((g: any) => !g.claimed);
        setGoals(unclaimedGoals);
      }

      // Fetch Activities
      const activitiesRes = await fetch("http://localhost:4000/api/activities", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (activitiesRes.ok) {
        const data = await activitiesRes.json();
        setActivities(data);
      }
    } catch (err) {
      console.error("Failed to fetch data", err);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreateGoal = async () => {
    if (!newGoalName || !newGoalTarget) {
      toast.error("Please fill all fields");
      return;
    }

    const token = localStorage.getItem("token");
    if (!token) return;

    try {
      const res = await fetch("http://localhost:4000/api/goals", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: newGoalName,
          target_value: parseFloat(newGoalTarget),
          deadline: null // Optional, can add date picker later
        }),
      });

      if (res.ok) {
        toast.success("Goal created successfully! 🎯");
        setNewGoalName("");
        setNewGoalTarget("");
        setOpen(false);
        fetchData(); // Refresh list
      } else {
        toast.error("Failed to create goal");
      }
    } catch (err) {
      console.error("Create goal error", err);
      toast.error("Something went wrong");
    }
  };

  const handleDeleteGoal = async (id: number) => {
    if (!confirm("Are you sure you want to delete this goal?")) return;

    const token = localStorage.getItem("token");
    if (!token) return;

    try {
      const res = await fetch(`http://localhost:4000/api/goals/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        toast.success("Goal deleted");
        fetchData();
      } else {
        toast.error("Failed to delete goal");
      }
    } catch (err) {
      console.error("Delete goal error", err);
      toast.error("Something went wrong");
    }
  };

  const handleEditClick = (goal: Goal) => {
    setEditingGoal(goal);
    setEditGoalName(goal.title);
    setEditGoalTarget(goal.target_value.toString());
  };

  const handleSaveEdit = async () => {
    if (!editingGoal || !editGoalName || !editGoalTarget) return;

    const token = localStorage.getItem("token");
    if (!token) return;

    try {
      const res = await fetch(`http://localhost:4000/api/goals/${editingGoal.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: editGoalName,
          target_value: parseFloat(editGoalTarget),
        }),
      });

      if (res.ok) {
        toast.success("Goal updated successfully");
        setEditingGoal(null);
        fetchData();
      } else {
        toast.error("Failed to update goal");
      }
    } catch (err) {
      console.error("Update goal error", err);
      toast.error("Something went wrong");
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground transition-colors duration-300">
      <Navbar />
      <main className="container py-8 animate-fade-in max-w-4xl">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold mb-2">Your Goals</h1>
            <p className="text-muted-foreground">Track your eco-friendly targets</p>
          </div>

          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="eco-gradient">
                <Plus className="h-5 w-5 mr-2" />
                New Goal
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create New Goal</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="goal-name">Goal Description</Label>
                  <Input
                    id="goal-name"
                    placeholder="e.g., Limit carbon footprint to 100kg"
                    value={newGoalName}
                    onChange={(e) => setNewGoalName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="goal-target">Target Limit (kg CO₂)</Label>
                  <Input
                    id="goal-target"
                    type="number"
                    placeholder="e.g., 100"
                    value={newGoalTarget}
                    onChange={(e) => setNewGoalTarget(e.target.value)}
                  />
                </div>
                <Button onClick={handleCreateGoal} className="w-full eco-gradient">
                  Create Goal
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid gap-6">
          {goals.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              No goals set yet. Create one to start tracking!
            </p>
          ) : (
            goals.map((goal) => {
              const progressPercent = Math.min((goal.progress / goal.target_value) * 100, 100);
              // Use database completed value (set by trigger)
              const isCompleted = goal.completed === 1 || goal.completed === true;

              return (
                <Card key={goal.id} className="transition-smooth border-l-4 border-l-primary">
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Target className="h-5 w-5 text-primary" />
                        {goal.title}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-sm font-medium ${isCompleted ? "text-green-600" : "text-blue-600"}`}>
                          {isCompleted ? "✅ Achieved" : "📊 On Track"}
                        </span>
                        <Button variant="ghost" size="icon" onClick={() => handleEditClick(goal)}>
                          <Edit className="h-4 w-4 text-muted-foreground hover:text-primary" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => handleDeleteGoal(goal.id)}>
                          <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                        </Button>
                      </div>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Current Usage</span>
                        <span className="font-medium">
                          {Number(goal.progress).toFixed(2)} / {goal.target_value} kg
                        </span>
                      </div>
                      <Progress
                        value={progressPercent}
                        className="h-3"
                      />
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <TrendingUp className="h-4 w-4" />
                        {progressPercent.toFixed(0)}% of limit used
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>

        <Card className="mt-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <History className="h-5 w-5 text-primary" />
              Recent Activity History (Last 5)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {activities.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                No activities logged yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Activity Type</TableHead>
                      <TableHead className="text-right">Emission (kg CO₂)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {activities.slice(0, 5).map((activity) => (
                      <TableRow key={activity.id}>
                        <TableCell className="font-medium">
                          {new Date(activity.date).toLocaleDateString()}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="text-lg">
                              {activity.type === "Car Travel" && "🚗"}
                              {activity.type === "Electricity Usage" && "⚡"}
                              {activity.type === "Food Consumption" && "🍔"}
                              {activity.type === "Flight Travel" && "✈️"}
                              {activity.type === "Bike/Walk" && "🚲"}
                            </span>
                            <span>{activity.type}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-bold text-primary">
                          {Number(activity.carbon_emission).toFixed(2)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Edit Goal Dialog */}
        <Dialog open={!!editingGoal} onOpenChange={(open) => !open && setEditingGoal(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Goal</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Goal Description</Label>
                <Input
                  value={editGoalName}
                  onChange={(e) => setEditGoalName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Target Limit (kg CO₂)</Label>
                <Input
                  type="number"
                  value={editGoalTarget}
                  onChange={(e) => setEditGoalTarget(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditingGoal(null)}>Cancel</Button>
              <Button onClick={handleSaveEdit}>Save Changes</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </main>
    </div>
  );
};

export default Goals;
