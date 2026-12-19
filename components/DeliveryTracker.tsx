
import React, { useState, useEffect } from 'react';

interface OrderStatus {
  id: string;
  location: string;
  status: 'Processing' | 'Shipped' | 'Delivered';
  item: string;
  estimatedDate: string;
}

const LOCATIONS = ['Dar es Salaam', 'Arusha', 'Mwanza', 'Dodoma', 'Zanzibar', 'Mbeya', 'Tanga'];
const ITEMS = ['iPhone 15 Pro Max', 'Infinix Note 30', 'Samsung Galaxy A54', 'Oraimo FreePods', 'Tecno Camon 20'];
const STATUSES: ('Processing' | 'Shipped' | 'Delivered')[] = ['Processing', 'Shipped', 'Delivered'];

export const DeliveryTracker: React.FC = () => {
  const [activeOrders, setActiveOrders] = useState<OrderStatus[]>([]);

  useEffect(() => {
    // Initial random orders
    const initial = Array.from({ length: 3 }).map((_, i) => generateOrder());
    setActiveOrders(initial);

    // Simulate new orders or status updates every 8 seconds
    const interval = setInterval(() => {
      setActiveOrders(prev => {
        const next = [...prev];
        // 50% chance to update an existing order's status, 50% to add a new one
        if (Math.random() > 0.5 && next.length > 0) {
          const idx = Math.floor(Math.random() * next.length);
          const currentStatus = next[idx].status;
          if (currentStatus === 'Processing') next[idx].status = 'Shipped';
          else if (currentStatus === 'Shipped') next[idx].status = 'Delivered';
          else next.splice(idx, 1, generateOrder()); // Replace delivered with new
        } else {
          if (next.length > 4) next.shift();
          next.push(generateOrder());
        }
        return next;
      });
    }, 8000);

    return () => clearInterval(interval);
  }, []);

  function generateOrder(): OrderStatus {
    const date = new Date();
    date.setDate(date.getDate() + Math.floor(Math.random() * 3) + 1);
    return {
      id: Math.random().toString(36).substring(2, 7).toUpperCase(),
      location: LOCATIONS[Math.floor(Math.random() * LOCATIONS.length)],
      item: ITEMS[Math.floor(Math.random() * ITEMS.length)],
      status: STATUSES[Math.floor(Math.random() * STATUSES.length)],
      estimatedDate: date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
    };
  }

  return (
    <div className="bg-slate-900 text-white py-10 px-4 sm:px-6 lg:px-8 border-t border-white/5">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-8">
          <div>
            <h3 className="text-xl font-black flex items-center space-x-2">
              <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
              <span>Live TZ Delivery Pulse</span>
            </h3>
            <p className="text-slate-400 text-sm font-medium mt-1">Real-time status of orders moving across the country.</p>
          </div>
          <div className="mt-4 md:mt-0 flex items-center space-x-6 text-xs font-bold uppercase tracking-widest text-slate-500">
            <div className="flex items-center space-x-2">
              <span className="w-2 h-2 bg-indigo-500 rounded-full" />
              <span>Processing</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="w-2 h-2 bg-blue-500 rounded-full" />
              <span>In Transit</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="w-2 h-2 bg-green-500 rounded-full" />
              <span>Delivered</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {activeOrders.map((order) => (
            <div key={order.id} className="bg-white/5 border border-white/10 rounded-2xl p-4 hover:bg-white/10 transition-all group">
              <div className="flex justify-between items-start mb-3">
                <span className="text-[10px] font-black bg-white/10 px-2 py-1 rounded text-indigo-300">#{order.id}</span>
                <span className={`text-[10px] font-black px-2 py-1 rounded uppercase tracking-tighter ${
                  order.status === 'Delivered' ? 'bg-green-500/20 text-green-400' :
                  order.status === 'Shipped' ? 'bg-blue-500/20 text-blue-400' :
                  'bg-indigo-500/20 text-indigo-400'
                }`}>
                  {order.status === 'Shipped' ? 'In Transit' : order.status}
                </span>
              </div>
              <h4 className="font-bold text-sm truncate">{order.item}</h4>
              <p className="text-slate-400 text-xs mt-1">Destination: <span className="text-white font-semibold">{order.location}</span></p>
              <div className="mt-4 pt-3 border-t border-white/5 flex justify-between items-center">
                <span className="text-[10px] text-slate-500 font-bold uppercase">Est. Delivery</span>
                <span className="text-xs font-black text-indigo-300">{order.estimatedDate}</span>
              </div>
              {/* Progress Bar Simulation */}
              <div className="mt-3 h-1 w-full bg-white/5 rounded-full overflow-hidden">
                <div 
                  className={`h-full transition-all duration-1000 ${
                    order.status === 'Delivered' ? 'w-full bg-green-500' :
                    order.status === 'Shipped' ? 'w-2/3 bg-blue-500' :
                    'w-1/3 bg-indigo-500'
                  }`}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
