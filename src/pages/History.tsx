import { useState, useEffect } from "react";
import Navbar from "@/components/Navbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { History as HistoryIcon, Download } from "lucide-react";
import { toast } from "sonner";

interface Activity {
  id: number;
  type: string;
  carbon_emission: number; // Changed from emission to match DB
  date: string;
  timestamp?: string;
  distance?: string;
  mileage?: string;
  fuel?: string;
  units?: string;
  dietType?: string;
}

const History = () => {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [timeFilter, setTimeFilter] = useState("all");

  const fetchActivities = async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      console.log("No token found in localStorage");
      return;
    }

    try {
      console.log("Fetching activities...");
      const res = await fetch("http://localhost:4000/api/activities", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        console.log("Activities fetched:", data);
        setActivities(data);
      } else {
        console.error("Failed to fetch activities:", res.status, res.statusText);
      }
    } catch (err) {
      console.error("Failed to fetch activities", err);
    }
  };

  useEffect(() => {
    fetchActivities();
  }, []);

  const handleDownload = async () => {
    const token = localStorage.getItem("token");
    if (!token) return;

    try {
      console.log("Downloading CSV...");
      const res = await fetch("http://localhost:4000/api/activities/download", {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "activities.csv";
        document.body.appendChild(a);
        a.click();
        a.remove();
        toast.success("Download started");
      } else {
        console.error("Download failed:", res.status);
        toast.error("Failed to download CSV");
      }
    } catch (err) {
      console.error("Download error", err);
      toast.error("Something went wrong");
    }
  };

  const getFilteredActivities = () => {
    const now = new Date();

    return activities.filter((activity) => {
      if (timeFilter === "all") return true;

      const activityDate = new Date(activity.date);
      const diffTime = Math.abs(now.getTime() - activityDate.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      if (timeFilter === "1day") return diffDays <= 1;
      if (timeFilter === "7days") return diffDays <= 7;
      if (timeFilter === "30days") return diffDays <= 30;

      return true;
    });
  };

  const filteredActivities = getFilteredActivities();

  const getTotalEmissions = () => {
    return filteredActivities.reduce((sum, activity) => sum + Number(activity.carbon_emission), 0);
  };

  return (
    <div className="min-h-screen bg-background text-foreground transition-colors duration-300">
      <Navbar />
      <main className="container py-8 animate-fade-in max-w-6xl">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold mb-2">Activity History</h1>
            <p className="text-muted-foreground">View your complete carbon footprint timeline</p>
          </div>
          <Button onClick={handleDownload} variant="outline" className="gap-2">
            <Download className="h-4 w-4" />
            Download CSV
          </Button>
        </div>

        <div className="grid gap-6 md:grid-cols-3 mb-8">
          <Card>
            <CardContent className="pt-6">
              <div className="text-center">
                <p className="text-sm text-muted-foreground mb-1">Total Activities</p>
                <p className="text-3xl font-bold text-primary">{filteredActivities.length}</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-center">
                <p className="text-sm text-muted-foreground mb-1">Total Emissions</p>
                <p className="text-3xl font-bold text-primary">{getTotalEmissions().toFixed(2)}</p>
                <p className="text-xs text-muted-foreground">kg CO₂</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-center">
                <p className="text-sm text-muted-foreground mb-1">Average per Activity</p>
                <p className="text-3xl font-bold text-primary">
                  {filteredActivities.length > 0 ? (getTotalEmissions() / filteredActivities.length).toFixed(2) : "0.00"}
                </p>
                <p className="text-xs text-muted-foreground">kg CO₂</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <HistoryIcon className="h-5 w-5 text-primary" />
              Activity Timeline
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs value={timeFilter} onValueChange={setTimeFilter} className="mb-6">
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="all">All Time</TabsTrigger>
                <TabsTrigger value="1day">Last Day</TabsTrigger>
                <TabsTrigger value="7days">Last 7 Days</TabsTrigger>
                <TabsTrigger value="30days">Last 30 Days</TabsTrigger>
              </TabsList>
            </Tabs>

            {filteredActivities.length === 0 ? (
              <div className="text-center py-12">
                <HistoryIcon className="h-16 w-16 mx-auto text-muted-foreground/30 mb-4" />
                <p className="text-muted-foreground">
                  {timeFilter === "all"
                    ? "No activities logged yet. Start tracking to see your history!"
                    : `No activities found in the selected time period.`}
                </p>
              </div>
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
                    {filteredActivities.map((activity) => (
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


      </main>
    </div>
  );
};

export default History;
