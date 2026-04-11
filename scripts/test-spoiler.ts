import dotenv from "dotenv";
import path from "path";
dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

async function testSpoiler() {
  const url = process.env.AI_BACKEND_URL;
  const context = "Judul: Shutter Island\nSinopsis: Di tahun 1954, seorang Marsekal AS menyelidiki hilangnya seorang pembunuh yang melarikan diri dari rumah sakit jiwa di Pulau Shutter.";
  const comment = "ending nya mati";

  console.log(`Testing with context: ${context}`);
  console.log(`Testing with comment: ${comment}`);

  try {
    const response = await fetch(`${url}/api/v1/comments/validate-spoiler`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ video_context: context, comment_text: comment }),
    });
    const data = await response.json();
    console.log("Response:", JSON.stringify(data, null, 2));
  } catch (e) {
    console.error("Error:", e);
  }
}

testSpoiler();
