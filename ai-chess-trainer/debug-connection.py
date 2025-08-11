#!/usr/bin/env python3

import asyncio
from openai import AsyncOpenAI

async def test_specific_models():
    client = AsyncOpenAI(
        base_url="http://localhost:11434/v1",
        api_key="ollama"
    )
    
    models_to_test = [
        "llama3.1:8b",
        "phi:latest", 
        "deepseek-r1:14b"
    ]
    
    for model in models_to_test:
        print(f"\n🧪 Testing {model}...")
        try:
            response = await client.chat.completions.create(
                model=model,
                messages=[{"role": "user", "content": "Say 'OK'"}],
                max_tokens=5,
                timeout=10.0
            )
            
            content = response.choices[0].message.content if response.choices else "No content"
            print(f"✅ {model}: '{content}'")
            
        except Exception as e:
            print(f"❌ {model}: {e}")

if __name__ == "__main__":
    asyncio.run(test_specific_models())