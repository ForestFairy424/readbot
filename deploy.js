require("dotenv").config();
const { REST, Routes, SlashCommandBuilder } = require("discord.js");

const commands = [
  new SlashCommandBuilder()
    .setName("join")
    .setDescription("VCに参加"),

  new SlashCommandBuilder()
    .setName("leave")
    .setDescription("VCから退出"),
];

const rest = new REST({ version: "10" }).setToken(process.env.TOKEN);

(async () => {
  try {
    console.log("コマンド登録中...");

    await rest.put(
      Routes.applicationCommands(process.env.CLIENT_ID),
      { body: commands }
    );

    console.log("✅ 登録完了");
  } catch (error) {
    console.error(error);
  }
})();