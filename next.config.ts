import type { NextConfig } from "next";
import { firebaseServerEnvironment } from "./src/lib/firebase/serverEnvironment";

firebaseServerEnvironment(process.env);

const nextConfig: NextConfig = {
  /* config options here */
};

export default nextConfig;
