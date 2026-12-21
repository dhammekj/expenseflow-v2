// Convert username into an internal email
function usernameToEmail(username) {
    return username.trim().toLowerCase() + "@expenseflow.invalid";
}

// REGISTER
async function signup() {
    const username = document.getElementById("signupUser").value.trim();
    const password = document.getElementById("signupPass").value;

    if (!/^[a-zA-Z0-9_]{2,24}$/.test(username)) {
        alert("Use 3-24 letters, numbers or underscores.");
        return;
    }

    if (password.length < 5) {
        alert("Password must contain at least 5 characters.");
        return;
    }

    const { data, error } = await supabaseClient.auth.signUp({
        email: usernameToEmail(username),
        password,
        options: {
            data: { username: username.toLowerCase() }
        }
    });

    if (error) {
        alert(error.message);
        return;
    }

    const { error: signOutError } = await supabaseClient.auth.signOut();

if (signOutError) {
    alert(signOutError.message);
    return;
}

alert("Account created successfully! Please log in.");

window.location.href = "index.html";
}

// LOGIN
async function login() {
    const username = document.getElementById("loginUser").value;
    const password = document.getElementById("loginPass").value;

    const { error } = await supabaseClient.auth.signInWithPassword({
        email: usernameToEmail(username),
        password
    });

    if (error) {
        alert(error.message);
        return;
    }

    window.location.href = "dashboard.html";
}

// LOGOUT
async function logout() {
    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        alert(error.message);
        return;
    }

    window.location.href = "index.html";
}