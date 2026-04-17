import React from 'react';
import { InvokeLLM } from '@/api/llm';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, Zap, AlertCircle } from 'lucide-react';

export default function MarketAlerts() {
  const { data: alerts, isLoading } = useQuery({
    queryKey: ['market-alerts'],
    queryFn: async () => {
      const result = await InvokeLLM({
        prompt: `As a real-time market intelligence system, identify and analyze the top 5 most significant market events happening RIGHT NOW that traders should be aware of.

For each event, provide:
- Event title and description
- Severity (Critical/High/Medium)
- Affected markets/assets
- Recommended action (Monitor/Act/Alert)
- Time sensitivity

Focus on: Major price movements, sentiment shifts, breaking news, central bank decisions, geopolitical events, economic data releases.`,
        add_context_from_internet: true,
        response_json_schema: {
          type: "object",
          properties: {
            alerts: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  description: { type: "string" },
                  severity: { type: "string" },
                  affected_markets: { 
                    type: "array",
                    items: { type: "string" }
                  },
                  action: { type: "string" },
                  timestamp: { type: "string" }
                }
              }
            }
          }
        }
      });
      return result.alerts || [];
    },
    staleTime: 1000 * 60 * 5, // Refresh every 5 minutes
    refetchInterval: 1000 * 60 * 5
  });

  const getSeverityConfig = (severity) => {
    const lower = severity?.toLowerCase() || '';
    if (lower.includes('critical')) {
      return {
        icon: AlertTriangle,
        color: 'text-rose-400',
        bg: 'bg-rose-500/10',
        border: 'border-rose-500/20',
        badgeClass: 'bg-rose-500/20 text-rose-400'
      };
    }
    if (lower.includes('high')) {
      return {
        icon: AlertCircle,
        color: 'text-amber-400',
        bg: 'bg-amber-500/10',
        border: 'border-amber-500/20',
        badgeClass: 'bg-amber-500/20 text-amber-400'
      };
    }
    return {
      icon: Zap,
      color: 'text-blue-400',
      bg: 'bg-blue-500/10',
      border: 'border-blue-500/20',
      badgeClass: 'bg-blue-500/20 text-blue-400'
    };
  };

  if (isLoading) {
    return (
      <Card className="bg-slate-900 border-slate-800">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2 text-white">
            <AlertTriangle className="w-5 h-5 text-rose-400 animate-pulse" />
            Market Alerts
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="animate-pulse p-3 bg-slate-800/50 rounded-lg">
              <div className="h-4 bg-slate-700 rounded mb-2 w-3/4"></div>
              <div className="h-3 bg-slate-700 rounded w-full"></div>
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  if (!alerts || alerts.length === 0) {
    return (
      <Card className="bg-slate-900 border-slate-800">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2 text-white">
            <Zap className="w-5 h-5 text-emerald-400" />
            Market Alerts
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-sm text-slate-400">No critical alerts at this time. Markets are stable.</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-slate-900 border-slate-800">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2 text-white">
            <AlertTriangle className="w-5 h-5 text-rose-400" />
            Live Market Alerts
          </CardTitle>
          <Badge className="bg-rose-500/20 text-rose-400 text-xs">
            Real-time
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {alerts.map((alert, idx) => {
          const config = getSeverityConfig(alert.severity);
          const Icon = config.icon;
          
          return (
            <div 
              key={idx} 
              className={`p-4 rounded-lg border ${config.bg} ${config.border} transition-all hover:scale-[1.02]`}
            >
              <div className="flex items-start gap-3">
                <Icon className={`w-5 h-5 ${config.color} mt-0.5 flex-shrink-0`} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <h4 className="text-sm font-bold text-white">{alert.title}</h4>
                    <Badge className={`${config.badgeClass} text-xs flex-shrink-0`}>
                      {alert.severity}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-300 mb-2">{alert.description}</p>
                  
                  {alert.affected_markets?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-2">
                      {alert.affected_markets.map((market, i) => (
                        <Badge key={i} variant="outline" className="text-xs text-white">
                          {market}
                        </Badge>
                      ))}
                    </div>
                  )}
                  
                  <div className="flex items-center justify-between text-xs">
                    <span className={config.color}>
                      Action: {alert.action}
                    </span>
                    <span className="text-slate-500">{alert.timestamp}</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}