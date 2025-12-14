import { useEffect, useState } from "react";
import { Coins } from "lucide-react";

const CoinMeter = () => {
    const [coins, setCoins] = useState(0);

    const fetchCoins = async () => {
        const token = localStorage.getItem("token");
        if (!token) return;

        try {
            const res = await fetch("http://localhost:4000/api/users/coins", {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (res.ok) {
                const data = await res.json();
                setCoins(data.coins);
            }
        } catch (err) {
            console.error("Failed to fetch coins:", err);
        }
    };

    useEffect(() => {
        fetchCoins();
        // Refresh coins every 30 seconds
        const interval = setInterval(fetchCoins, 30000);
        return () => clearInterval(interval);
    }, []);

    return (
        <div className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-yellow-400 to-yellow-600 rounded-full shadow-lg">
            <Coins className="h-5 w-5 text-white" />
            <span className="font-bold text-white text-lg">{coins}</span>
        </div>
    );
};

export default CoinMeter;
