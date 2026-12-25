import { demoParams } from "@/lib/demo";
import StorePage from "./view";

export const generateStaticParams = () => demoParams("slug");

export default function Page() {
  return <StorePage />;
}
