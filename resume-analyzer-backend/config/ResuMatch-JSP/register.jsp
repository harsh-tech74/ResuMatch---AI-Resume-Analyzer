<%@ page contentType="text/html;charset=UTF-8" language="java" %>
    <!DOCTYPE html>
    <html>

    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>ResuMatch | Register</title>

        <style>

            :root {
    --purple: #e6005c;
    --purple-dark: #b9004b;
    --purple-rgb: 230, 0, 92;
}

            * {
                margin: 0;
                padding: 0;
                box-sizing: border-box;
                font-family: Arial, sans-serif;
            }

            body {
                min-height: 100vh;
                display: flex;
                justify-content: center;
                align-items: center;
                background: #f4f5f9;
            }

            .register-container {
                width: 400px;
                max-width: 92%;
                padding: 35px;
                background: white;
                border-radius: 14px;
                box-shadow: 0 8px 30px rgba(0, 0, 0, 0.08);
            }

            .logo {
                text-align: center;
                font-size: 28px;
                font-weight: bold;
                color: #db2777;
                margin-bottom: 10px;
            }

            h2 {
                text-align: center;
                margin-bottom: 8px;
                color: #222;
            }

            .subtitle {
                text-align: center;
                color: #777;
                margin-bottom: 25px;
                font-size: 14px;
            }

            .form-group {
                margin-bottom: 17px;
            }

            label {
                display: block;
                margin-bottom: 7px;
                font-size: 14px;
                color: #333;
            }

            input {
                width: 100%;
                padding: 12px;
                border: 1px solid #ddd;
                border-radius: 7px;
                outline: none;
            }

            input:focus {
                border-color: #db2777;
            }

         button {
    width: 100%;
    height: 48px;
    margin-top: 25px;
    border: none;
    border-radius: 10px;
    background: linear-gradient(135deg, var(--purple), var(--purple-dark));
    color: white;
    font-size: 15px;
    font-weight: 600;
    cursor: pointer;
    transition: transform 0.2s, box-shadow 0.2s, opacity 0.2s;
    box-shadow: 0 8px 18px rgba(var(--purple-rgb), 0.28);
}

            button:hover {
                opacity: 0.9;
            }

            button:disabled {
                opacity: 0.6;
                cursor: not-allowed;
            }

            #message {
                margin-top: 15px;
                text-align: center;
                font-size: 14px;
            }

            .login-link {
                text-align: center;
                margin-top: 20px;
                font-size: 14px;
                color: #666;
            }

            .login-link a {
                color: #db2777;
                text-decoration: none;
            }
        </style>
    </head>

    <body>
        <div class="register-container">

            <div class="logo">ResuMatch</div>

            <h2>Create Account</h2>

            <p class="subtitle">
                Register to start analyzing your resume
            </p>

            <form id="registerForm">

                <div class="form-group">
                    <label for="name">Full Name</label>
                    <input type="text" id="name" name="name" placeholder="Enter your full name" required>
                </div>

                <div class="form-group">
                    <label for="email">Email Address</label>
                    <input type="email" id="email" name="email" placeholder="Enter your email" required>
                </div>

                <div class="form-group">
                    <label for="password">Password</label>
                    <input type="password" id="password" name="password" placeholder="Create a password" required>
                </div>

                <div class="form-group">
                    <label for="confirmPassword">Confirm Password</label>
                    <input type="password" id="confirmPassword" placeholder="Confirm your password" required>
                </div>

                <button type="submit" id="registerButton">
                    Create Account
                </button>

                <p id="message"></p>

            </form>

            <p class="login-link">
                Already have an account?
                <a href="http://localhost:5173/login">Login</a>
            </p>

        </div>

        <script>
            const form = document.getElementById("registerForm");
            const message = document.getElementById("message");
            const button = document.getElementById("registerButton");

            form.addEventListener("submit", async function (event) {
                event.preventDefault();

                const name = document.getElementById("name").value.trim();
                const email = document.getElementById("email").value.trim();
                const password = document.getElementById("password").value;
                const confirmPassword =
                    document.getElementById("confirmPassword").value;

                if (password !== confirmPassword) {
                    message.style.color = "red";
                    message.textContent = "Passwords do not match.";
                    return;
                }

                button.disabled = true;
                button.textContent = "Creating Account...";
                message.textContent = "";

                try {
                    const response = await fetch(
                        "http://localhost:5000/api/auth/register",
                        {
                            method: "POST",
                            headers: {
                                "Content-Type": "application/json"
                            },
                            body: JSON.stringify({
                                name,
                                email,
                                password
                            })
                        }
                    );

                    const data = await response.json();

                    if (!response.ok) {
                        throw new Error(
                            data.message || data.error || "Registration failed."
                        );
                    }

                    message.style.color = "green";
                    message.textContent =
                        data.message || "Account created successfully!";

                    form.reset();

                } catch (error) {
                    message.style.color = "red";
                    message.textContent =
                        error.message || "Unable to connect to server.";
                } finally {
                    button.disabled = false;
                    button.textContent = "Create Account";
                }
            });
        </script>

    </body>

    </html>