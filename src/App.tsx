import type { ReactNode } from "react";
import { Layout } from "./components/Layout";
import { useRoute } from "./router";
import { Dashboard } from "./pages/Dashboard";
import { Customers } from "./pages/Customers";
import { CustomerDetail } from "./pages/CustomerDetail";
import { Services } from "./pages/Services";
import { Finance } from "./pages/Finance";
import { Parts } from "./pages/Parts";
import { Reminders } from "./pages/Reminders";
import { Reports } from "./pages/Reports";
import { Settings } from "./pages/Settings";
import { More } from "./pages/More";

export function App() {
  const route = useRoute();
  const [first, second] = route.segments;

  let page: ReactNode;
  switch (first) {
    case undefined:
      page = <Dashboard />;
      break;
    case "customers":
      page = second ? <CustomerDetail id={second} /> : <Customers route={route} />;
      break;
    case "services":
      page = <Services route={route} />;
      break;
    case "finance":
      page = <Finance />;
      break;
    case "parts":
      page = <Parts route={route} />;
      break;
    case "reminders":
      page = <Reminders route={route} />;
      break;
    case "reports":
      page = <Reports />;
      break;
    case "settings":
      page = <Settings />;
      break;
    case "more":
      page = <More />;
      break;
    default:
      page = <Dashboard />;
  }

  return <Layout route={route}>{page}</Layout>;
}

export default App;
