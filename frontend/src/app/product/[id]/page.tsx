import { demoParams } from "@/lib/demo";
import ProductPage from "./view";

export const generateStaticParams = () => demoParams("id");

export default function Page() {
  return <ProductPage />;
}
