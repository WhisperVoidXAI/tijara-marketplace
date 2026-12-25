import { demoParams } from "@/lib/demo";
import OrderPage from "./view";

export const generateStaticParams = () => demoParams("id");

export default function Page() {
  return <OrderPage />;
}
