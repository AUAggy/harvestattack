import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import { SessionProvider } from "./state/SessionProvider";
import Home from "./pages/Home";
import Understand from "./pages/Understand";
import Learn from "./pages/Learn";
import Assess from "./pages/Assess";
import Act from "./pages/Act";
import Share from "./pages/Share";
import Sources from "./pages/Sources";
import NotFound from "./pages/NotFound";

/** The whole site. The caller supplies the router: browser, static (build), or memory (tests). */
const App = () => (
  <SessionProvider>
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/understand" element={<Understand />} />
        <Route path="/learn" element={<Learn />} />
        <Route path="/assess" element={<Assess />} />
        <Route path="/act" element={<Act />} />
        <Route path="/share" element={<Share />} />
        <Route path="/sources" element={<Sources />} />
        {/* Rendered inside the layout so the not-found page keeps the nav, footer and main landmark. */}
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  </SessionProvider>
);

export default App;
