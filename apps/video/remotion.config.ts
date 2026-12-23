import { Config } from "@remotion/cli/config";

Config.setEntryPoint("./src/main.ts");
Config.setPublicDir("../web/public");
Config.setStudioPort(3200);
Config.setVideoImageFormat("png");
Config.setColorSpace("bt709");
Config.setX264Preset("slower");
Config.setCrf(24);
