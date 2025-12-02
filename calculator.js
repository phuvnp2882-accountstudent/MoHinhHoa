// Calculator Gaussian Plume - JavaScript
// Version 5.1.1 - FIX logout + reset safe + keyframes
// Đầu vào tải lượng: g/s (100 g/s thay vì 0.1 kg/s)

// ====================== BIẾN TOÀN CỤC ======================
let calculationResults = [];
let currentUser = null;

// Helper DOM an toàn
const $ = (id) => document.getElementById(id);

// ====================== CẤU TRÚC HỆ SỐ TỪ PDF ======================
// Bảng 1: Hệ số mũ n cho tính vận tốc gió tại độ cao H
const WIND_EXPONENTS = {
  rural: { A: 0.07, B: 0.07, C: 0.1, D: 0.15, E: 0.35, F: 0.55 },
  urban: { A: 0.15, B: 0.15, C: 0.2, D: 0.25, E: 0.3, F: 0.3 },
};

// Bảng 2: Hệ số I, J, K cho σy và σz
const SIGMA_COEFFICIENTS = {
  A: { I_y: -1.104, J_y: 0.9878, K_y: -0.0076, I_z: 4.679, J_z: -1.7172, K_z: 0.277 },
  B: { I_y: -1.634, J_y: 1.035, K_y: -0.0096, I_z: -1.999, J_z: 0.8752, K_z: 0.0136 },
  C: { I_y: -2.054, J_y: 1.0231, K_y: -0.0076, I_z: -2.341, J_z: 0.9477, K_z: -0.002 },
  D: { I_y: -2.555, J_y: 1.0423, K_y: -0.0087, I_z: -3.186, J_z: 1.1737, K_z: -0.0316 },
  E: { I_y: -2.754, J_y: 1.0106, K_y: -0.0064, I_z: -3.783, J_z: 1.301, K_z: -0.045 },
  F: { I_y: -3.143, J_y: 1.0148, K_y: -0.007, I_z: -4.49, J_z: 1.4024, K_z: -0.054 },
};

// ====================== HÀM USER ======================
function loadUserInfo() {
  const userData = localStorage.getItem("currentUser");

  if (userData) {
    try {
      currentUser = JSON.parse(userData);
      if ($("userName")) $("userName").textContent = `Xin chào, ${currentUser.name}`;
      if ($("userMSSV")) $("userMSSV").textContent = currentUser.mssv;
      if ($("userClass")) $("userClass").textContent = currentUser.class;
      if ($("userRole")) $("userRole").textContent = currentUser.role;
    } catch (error) {
      console.error("Lỗi parse user data:", error);
      redirectToLogin();
    }
  } else {
    redirectToLogin();
  }
}

function redirectToLogin() {
  alert("Vui lòng đăng nhập để sử dụng máy tính!");
  window.location.href = "index.html";
}

// ====================== TAB ======================
function switchTab(tabName) {
  document.querySelectorAll(".tab-content").forEach((tab) => tab.classList.remove("active"));
  document.querySelectorAll(".tab").forEach((tab) => tab.classList.remove("active"));

  const tabContent = $(`${tabName}-tab`);
  const tabButton = document.querySelector(`[data-tab="${tabName}"]`);

  if (tabContent) tabContent.classList.add("active");
  if (tabButton) tabButton.classList.add("active");
}

// ====================== TEXT LABELS ======================
function getStabilityText(stability) {
  const texts = {
    A: "Rất không ổn định",
    B: "Không ổn định",
    C: "Hơi không ổn định",
    D: "Trung tính",
    E: "Hơi ổn định",
    F: "Ổn định",
  };
  return texts[stability] || "Trung tính";
}

function getAreaText(areaType) {
  return areaType === "rural" ? "Nông thôn" : "Thành phố";
}

// ====================== WIND SPEED ======================
function getWindExponent(stability, areaType) {
  const exponents = WIND_EXPONENTS[areaType] || WIND_EXPONENTS.rural;
  return exponents[stability] ?? exponents.D;
}

function calculateWindSpeedAtHeight(u10, H, stability, areaType) {
  const n = getWindExponent(stability, areaType);
  const uH = u10 * Math.pow(H / 10, n);
  return { uH, exponent: n };
}

// ====================== SIGMA ======================
function calculateSigmaY(x, stability) {
  const coeff = SIGMA_COEFFICIENTS[stability] || SIGMA_COEFFICIENTS.D;
  const ln_x = Math.log(x);
  return Math.exp(coeff.I_y + coeff.J_y * ln_x + coeff.K_y * Math.pow(ln_x, 2));
}

function calculateSigmaZ(x, stability) {
  const coeff = SIGMA_COEFFICIENTS[stability] || SIGMA_COEFFICIENTS.D;
  const ln_x = Math.log(x);
  return Math.exp(coeff.I_z + coeff.J_z * ln_x + coeff.K_z * Math.pow(ln_x, 2));
}

// ====================== CONCENTRATION ======================
function calculateConcentration(M_kgps, uH, H, sigma_y, sigma_z) {
  const denominator = 2 * Math.PI * uH * sigma_y * sigma_z;
  const exponent = -Math.pow(H, 2) / (2 * Math.pow(sigma_z, 2));
  return (M_kgps / denominator) * Math.exp(exponent);
}

// ====================== MAIN CALC ======================
function calculateGaussianPlume() {
  console.log("Bắt đầu tính toán Gaussian Plume...");

  const M_gps = parseFloat($("emissionRate")?.value);
  const M_kgps = M_gps / 1000;

  const u10 = parseFloat($("windSpeed10m")?.value);
  const hs = parseFloat($("stackHeight")?.value);
  const delta_h = parseFloat($("plumeRise")?.value);
  const stability = $("stabilityClass")?.value;
  const areaType = $("areaType") ? $("areaType").value : "rural";

  const distancesText = $("distances")?.value || "";

  const x_distances = distancesText
    .split(",")
    .map((d) => parseFloat(d.trim()))
    .filter((d) => !isNaN(d) && d > 0);

  if (!M_gps || isNaN(M_gps) || M_gps <= 0) {
    alert("Vui lòng nhập tải lượng phát thải M hợp lệ (g/s)!");
    return;
  }
  if (!u10 || isNaN(u10) || u10 <= 0) {
    alert("Vui lòng nhập vận tốc gió u10 hợp lệ (m/s)!");
    return;
  }
  if (!hs || isNaN(hs) || hs <= 0) {
    alert("Vui lòng nhập chiều cao ống khói hs hợp lệ (m)!");
    return;
  }
  if (isNaN(delta_h) || delta_h < 0) {
    alert("Vui lòng nhập độ nâng luồng khói Δh hợp lệ (m)!");
    return;
  }
  if (!stability) {
    alert("Vui lòng chọn cấp ổn định khí quyển!");
    return;
  }
  if (x_distances.length === 0) {
    alert("Vui lòng nhập ít nhất một khoảng cách hợp lệ!");
    return;
  }

  const loadingEl = $("loading");
  if (loadingEl) loadingEl.style.display = "block";

  setTimeout(() => {
    try {
      const H = hs + delta_h;

      const windData = calculateWindSpeedAtHeight(u10, H, stability, areaType);
      const uH = windData.uH;
      const windExponent = windData.exponent;

      calculationResults = x_distances.map((x) => {
        const sigma_y = calculateSigmaY(x, stability);
        const sigma_z = calculateSigmaZ(x, stability);
        const C = calculateConcentration(M_kgps, uH, H, sigma_y, sigma_z);

        return {
          distance: x,
          effectiveHeight: H,
          windSpeed10m: u10,
          windSpeedAtH: uH,
          windExponent,
          stability,
          areaType,
          sigmaY: sigma_y,
          sigmaZ: sigma_z,
          concentration: C,
          emissionRate_gps: M_gps,
          emissionRate_kgps: M_kgps,
        };
      });

      displayResults();
      updateChart();
      switchTab("results");

      console.log("✅ Tính toán hoàn tất!", {
        so_diem: calculationResults.length,
        M_gps: `${M_gps} g/s`,
        M_kgps: `${M_kgps} kg/s`,
        H: `${H.toFixed(1)} m`,
        uH: `${uH.toFixed(2)} m/s`,
        n: windExponent,
      });
    } catch (error) {
      console.error("❌ Lỗi khi tính toán:", error);
      alert("Có lỗi xảy ra khi tính toán:\n" + error.message);
    } finally {
      if (loadingEl) loadingEl.style.display = "none";
    }
  }, 300);
}

// ====================== DISPLAY RESULTS ======================
function displayResults() {
  const container = $("resultsContainer");
  if (!container) return;

  if (calculationResults.length === 0) {
    container.innerHTML = `
      <p style="text-align: center; color: #666; padding: 40px;">
        <i class="fas fa-exclamation-triangle fa-2x"></i><br><br>
        Chưa có dữ liệu tính toán
      </p>
    `;
    return;
  }

  const firstResult = calculationResults[0];
  const M_gps = parseFloat($("emissionRate")?.value);
  const M_kgps = M_gps / 1000;
  const u10 = parseFloat($("windSpeed10m")?.value);
  const hs = parseFloat($("stackHeight")?.value);
  const delta_h = parseFloat($("plumeRise")?.value);
  const stability = $("stabilityClass")?.value;
  const areaType = firstResult.areaType;

  const stabilityText = getStabilityText(stability);
  const areaText = getAreaText(areaType);
  const H = hs + delta_h;
  const n = firstResult.windExponent;
  const uH = firstResult.windSpeedAtH;

  const maxConcentration = Math.max(...calculationResults.map((r) => r.concentration));
  const maxResult = calculationResults.find((r) => r.concentration === maxConcentration);
  const maxDistance = maxResult ? maxResult.distance : 0;

  let html = `
    <div class="results-summary">
      <h3 style="color: #1a2980; margin-bottom: 20px;">
        <i class="fas fa-info-circle"></i> Tổng hợp thông số
      </h3>

      <div class="results-grid">
        <div class="result-item">
          <h4>Tải lượng khí thải</h4>
          <div class="result-value">${M_gps.toFixed(2)}</div>
          <span class="result-unit">g/s</span>
          <div style="font-size: 0.85em; color: #666; margin-top: 5px;">
          </div>
        </div>

        <div class="result-item">
          <h4>Vận tốc gió tại 10m</h4>
          <div class="result-value">${u10.toFixed(2)}</div>
          <span class="result-unit">m/s</span>
        </div>

        <div class="result-item">
          <h4>Chiều cao hiệu dụng (H)</h4>
          <div class="result-value">${H.toFixed(1)}</div>
          <span class="result-unit">m</span>
          <div style="font-size: 0.85em; color: #666; margin-top: 5px;">
          </div>
        </div>

        <div class="result-item">
          <h4>Vận tốc gió tại H</h4>
          <div class="result-value">${uH.toFixed(2)}</div>
          <span class="result-unit">m/s</span>
          <div style="font-size: 0.85em; color: #666; margin-top: 5px;">
          </div>
        </div>

        <div class="result-item">
          <h4>Cấp ổn định</h4>
          <div class="result-value">${stability}</div>
          <div style="font-size: 0.85em; color: #666; margin-top: 5px;">
            ${stabilityText}
          </div>
        </div>

        <div class="result-item">
          <h4>Khu vực</h4>
          <div class="result-value">${areaType === "rural" ? "NT" : "TP"}</div>
          <span class="result-unit">${areaText}</span>
        </div>
      </div>
    </div>

    <h3 style="margin-top: 30px; color: #6a11cb; border-bottom: 2px solid #f0f0f0; padding-bottom: 10px;">
      <i class="fas fa-table"></i> Kết quả chi tiết theo khoảng cách
    </h3>

    <div style="overflow-x: auto; margin-top: 20px;">
      <table class="results-table">
        <thead>
          <tr>
            <th>x (m)</th>
            <th>σ<sub>y</sub> (m)</th>
            <th>σ<sub>z</sub> (m)</th>
            <th>C (kg/m³)</th>
            <th>C (μg/m³)</th>
            <th>C (mg/m³)</th>
          </tr>
        </thead>
        <tbody>
  `;

  calculationResults.forEach((result) => {
    const C_kg = result.concentration;
    const C_ug = C_kg * 1e9;
    const C_mg = C_kg * 1e6;

    const isMaxRow = result.concentration === maxConcentration;
    const rowStyle = isMaxRow ? "background: rgba(255, 65, 108, 0.08); font-weight: 600;" : "";

    html += `
      <tr style="${rowStyle}">
        <td><strong>${result.distance}</strong></td>
        <td style="color: #2575fc;">${result.sigmaY.toFixed(2)}</td>
        <td style="color: #11998e;">${result.sigmaZ.toFixed(2)}</td>
        <td style="font-family: 'Courier New', monospace; color: #333;">
          ${C_kg.toExponential(6)}
        </td>
        <td style="color: #6a11cb; font-weight: 600;">
          ${C_ug.toFixed(2)}
        </td>
        <td style="color: #ff416c;">
          ${C_mg.toExponential(6)}
        </td>
      </tr>
    `;
  });

  html += `
        </tbody>
      </table>
    </div>
  `;

  container.innerHTML = html;
}

// ====================== CHART ======================
function updateChart() {
  if (calculationResults.length === 0) return;

  const chartElement = $("concentrationChart");
  if (!chartElement) return;

  if (typeof Plotly === "undefined") {
    chartElement.innerHTML = `
      <div style="text-align:center;padding:40px;color:#666;">
        <b>Thiếu Plotly</b>: Vui lòng nhúng Plotly trước file JS này.
      </div>
    `;
    return;
  }

  // CỐ ĐỊNH: line + μg/m³
  const distances = calculationResults.map((r) => r.distance / 1000); // km
  const concentrations = calculationResults.map((r) => r.concentration * 1e9); // ug/m3
  const unitText = "μg/m³";

  const maxConcentration = Math.max(...concentrations);
  const maxIndex = concentrations.indexOf(maxConcentration);

  const traces = [
    {
      x: distances,
      y: concentrations,
      mode: "lines+markers",
      type: "scatter",
      name: `Nồng độ (${unitText})`,
      line: { color: "#6a11cb", width: 3, shape: "spline" },
      marker: { size: 8, color: "#2575fc", line: { width: 1, color: "white" } },
      hovertemplate: "Khoảng cách: %{x:.1f} km<br>Nồng độ: %{y:.4f} " + unitText + "<extra></extra>",
    },
  ];

  if (maxIndex >= 0) {
    traces.push({
      x: [distances[maxIndex]],
      y: [maxConcentration],
      mode: "markers",
      type: "scatter",
      name: "Nồng độ cao nhất",
      marker: { size: 16, color: "#ff416c", symbol: "star", line: { width: 2, color: "white" } },
      hovertemplate: "Nồng độ cao nhất<br>%{x:.1f} km: %{y:.4f} " + unitText + "<extra></extra>",
    });
  }

  const layout = {
    title: { text: `Phân bố nồng độ theo khoảng cách từ nguồn (${unitText})`, font: { size: 18, family: "Inter, sans-serif", color: "#1a2980" } },
    xaxis: { title: { text: "Khoảng cách từ nguồn (km)", font: { size: 14, color: "#666" } }, gridcolor: "#f0f0f0", zerolinecolor: "#ddd", showgrid: true, tickformat: ".1f" },
    yaxis: { title: { text: `Nồng độ (${unitText})`, font: { size: 14, color: "#666" } }, gridcolor: "#f0f0f0", zerolinecolor: "#ddd", showgrid: true },
    plot_bgcolor: "#f9f9f9",
    paper_bgcolor: "white",
    font: { family: "Inter, sans-serif", color: "#333" },
    hovermode: "closest",
    showlegend: true,
    legend: { x: 0.02, y: 0.98, bgcolor: "rgba(255, 255, 255, 0.9)", bordercolor: "#ddd", borderwidth: 1, font: { size: 12 } },
    margin: { l: 60, r: 30, t: 60, b: 60 },
  };

  if (maxIndex >= 0) {
    layout.annotations = [
      {
        x: distances[maxIndex],
        y: maxConcentration,
        text: `Cao nhất: ${maxConcentration.toFixed(4)} ${unitText}`,
        showarrow: true,
        arrowhead: 2,
        arrowsize: 1,
        arrowwidth: 2,
        arrowcolor: "#ff416c",
        ax: 20,
        ay: -40,
        bgcolor: "rgba(255, 255, 255, 0.9)",
        bordercolor: "#ff416c",
        borderwidth: 1,
        borderpad: 4,
        font: { size: 12, color: "#ff416c", family: "Inter, sans-serif" },
      },
    ];
  }

  Plotly.newPlot("concentrationChart", traces, layout, { responsive: true });
}

// ====================== EXPORT CSV ======================
function exportResults() {
  if (calculationResults.length === 0) {
    alert("Chưa có dữ liệu để xuất!");
    return;
  }

  const firstResult = calculationResults[0];
  const M_gps = parseFloat($("emissionRate")?.value);
  const M_kgps = M_gps / 1000;
  const u10 = parseFloat($("windSpeed10m")?.value);
  const hs = parseFloat($("stackHeight")?.value);
  const delta_h = parseFloat($("plumeRise")?.value);
  const stability = $("stabilityClass")?.value;
  const areaType = firstResult.areaType;

  const areaText = getAreaText(areaType);
  const stabilityText = getStabilityText(stability);
  const H = hs + delta_h;
  const n = firstResult.windExponent;
  const uH = firstResult.windSpeedAtH;

  let csvContent = "KẾT QUẢ TÍNH TOÁN GAUSSIAN PLUME - NHÓM 3\n";
  csvContent += "Sử dụng công thức chính xác từ PDF\n";
  csvContent += "LƯU Ý: Tải lượng đầu vào là g/s, được chuyển đổi sang kg/s cho tính toán\n";
  csvContent += `Thời gian: ${new Date().toLocaleString()}\n`;
  csvContent += `Người thực hiện: ${currentUser ? currentUser.name : "N/A"}\n`;
  csvContent += `MSSV: ${currentUser ? currentUser.mssv : "N/A"}\n\n`;

  csvContent += "THÔNG SỐ ĐẦU VÀO\n";
  csvContent += "Tham số,Giá trị,Đơn vị,Ghi chú\n";
  csvContent += `Tốc độ phát thải (M),${M_gps.toFixed(4)},g/s,Đầu vào từ người dùng\n`;
  csvContent += `Tốc độ phát thải (M),${M_kgps.toExponential(6)},kg/s,Đã chuyển đổi cho tính toán\n`;
  csvContent += `Vận tốc gió tại 10m (u10),${u10.toFixed(2)},m/s\n`;
  csvContent += `Chiều cao ống khói (hs),${hs},m\n`;
  csvContent += `Độ nâng luồng khói (Δh),${delta_h},m\n`;
  csvContent += `Chiều cao hiệu dụng (H),${H.toFixed(1)},m,= hs + Δh\n`;
  csvContent += `Vận tốc gió tại H (uH),${uH.toFixed(2)},m/s\n`;
  csvContent += `Hệ số mũ n,${n},-\n`;
  csvContent += `Cấp ổn định,${stability},${stabilityText}\n`;
  csvContent += `Khu vực,${areaType},${areaText}\n\n`;

  csvContent += `HỆ SỐ TÍNH TOÁN TỪ PDF (Cấp ổn định ${stability})\n`;
  csvContent += "Loại,I_y,J_y,K_y,I_z,J_z,K_z\n";
  const coeff = SIGMA_COEFFICIENTS[stability] || SIGMA_COEFFICIENTS.D;
  csvContent += `${stability},${coeff.I_y},${coeff.J_y},${coeff.K_y},${coeff.I_z},${coeff.J_z},${coeff.K_z}\n\n`;

  csvContent += "KẾT QUẢ TÍNH TOÁN CHI TIẾT\n";
  csvContent += "Khoảng cách (m),σy (m),σz (m),Nồng độ (kg/m³),Nồng độ (μg/m³),Nồng độ (mg/m³),Ghi chú\n";

  const maxConcentration = Math.max(...calculationResults.map((r) => r.concentration));

  calculationResults.forEach((result) => {
    const C_kg = result.concentration;
    const C_ug = C_kg * 1e9;
    const C_mg = C_kg * 1e6;

    const isMax = Math.abs(C_kg - maxConcentration) < 1e-15;
    const note = isMax ? "NỒNG ĐỘ CAO NHẤT" : "";

    csvContent += `${result.distance},${result.sigmaY.toFixed(4)},${result.sigmaZ.toFixed(4)},`;
    csvContent += `${C_kg.toExponential(8)},${C_ug.toFixed(4)},${C_mg.toExponential(8)},${note}\n`;
  });

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);

  link.setAttribute("href", url);
  link.setAttribute("download", `gaussian_plume_${M_gps}gps_${stability}_${areaType}_${new Date().toISOString().slice(0, 10)}.csv`);
  link.style.visibility = "hidden";

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  alert(`✅ Kết quả đã được xuất ra file CSV!\nTải lượng: ${M_gps} g/s | Cấp ổn định: ${stability} | Khu vực: ${areaText}`);
}

// ====================== RESET (SAFE) ======================
function resetForm() {
  const setVal = (id, val) => {
    const el = $(id);
    if (el) el.value = val;
  };

  setVal("stackHeight", 100);
  setVal("plumeRise", 20);
  setVal("emissionRate", 100); // g/s
  setVal("windSpeed10m", 6);
  setVal("stabilityClass", "D");

  const areaTypeSelect = $("areaType");
  if (areaTypeSelect) areaTypeSelect.value = "rural";

  setVal("distances", "1000, 2000, 3000, 4000, 5000");

  // Có thể không tồn tại (vì bạn cố định chart rồi)
  setVal("chartType", "line");
  setVal("concentrationUnit", "ug");

  calculationResults = [];

  const container = $("resultsContainer");
  if (container) {
    container.innerHTML = `
      <p style="text-align: center; color: #666; padding: 40px;">
        <i class="fas fa-calculator fa-2x"></i><br><br>
        Nhấn nút "Tính toán" để xem kết quả<br>
        <small>Tải lượng mặc định: 100 g/s</small>
      </p>
    `;
  }

  const chartElement = $("concentrationChart");
  if (chartElement) {
    if (typeof Plotly !== "undefined") {
      try {
        Plotly.purge("concentrationChart");
      } catch (e) {}
    }
    chartElement.innerHTML = `
      <div style="text-align: center; padding: 100px 20px; color: #666;">
        <i class="fas fa-chart-line fa-3x"></i><br><br>
        <h3>Biểu đồ Gaussian Plume</h3>
        <p>Sử dụng hệ số từ PDF - Thực hiện tính toán để xem kết quả</p>
        <p><small>Đầu vào tải lượng: g/s</small></p>
      </div>
    `;
  }

  console.log("Đã reset form về giá trị mặc định (100 g/s)");
}

// ====================== LOGOUT ======================
function logout() {
  const logoutBtn = $("logoutBtn");
  const originalText = logoutBtn ? logoutBtn.innerHTML : "";

  try {
    if (logoutBtn) {
      logoutBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Đang đăng xuất...';
      logoutBtn.disabled = true;
    }

    const wrapper = document.querySelector(".calculator-wrapper");
    if (wrapper) {
      wrapper.style.opacity = "0.7";
      wrapper.style.transition = "opacity 0.3s ease";
    }

    setTimeout(() => {
      try {
        localStorage.removeItem("currentUser");
        sessionStorage.clear();

        currentUser = null;
        calculationResults = [];

        resetForm();
        showLogoutNotification();

        setTimeout(() => {
          window.location.href = "index.html";
        }, 1500);
      } catch (err) {
        console.error("❌ Lỗi khi hoàn tất đăng xuất:", err);
        alert("Đăng xuất bị lỗi. Mở Console (F12) để xem chi tiết.");
        if (logoutBtn) {
          logoutBtn.innerHTML = originalText;
          logoutBtn.disabled = false;
        }
      }
    }, 800);
  } catch (err) {
    console.error("❌ Lỗi ngay khi bắt đầu logout:", err);
    alert("Đăng xuất bị lỗi. Mở Console (F12) để xem chi tiết.");
    if (logoutBtn) {
      logoutBtn.innerHTML = originalText;
      logoutBtn.disabled = false;
    }
  }
}

function showLogoutNotification() {
  const overlay = document.createElement("div");
  overlay.style.cssText = `
    position: fixed;
    top: 0; left: 0;
    width: 100%; height: 100%;
    background: rgba(0, 0, 0, 0.8);
    display: flex;
    justify-content: center;
    align-items: center;
    z-index: 9999;
    animation: fadeIn 0.5s ease;
  `;

  const notification = document.createElement("div");
  notification.style.cssText = `
    background: white;
    padding: 40px;
    border-radius: 15px;
    text-align: center;
    max-width: 400px;
    width: 90%;
    animation: slideUp 0.5s ease;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
  `;

  const icon = document.createElement("div");
  icon.style.cssText = `
    width: 80px;
    height: 80px;
    background: linear-gradient(135deg, #38ef7d, #11998e);
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 0 auto 20px;
    animation: bounce 0.5s ease;
  `;

  const checkIcon = document.createElement("i");
  checkIcon.className = "fas fa-check fa-2x";
  checkIcon.style.color = "white";
  icon.appendChild(checkIcon);

  const title = document.createElement("h3");
  title.textContent = "Đăng xuất thành công!";
  title.style.cssText = `
    color: #11998e;
    margin-bottom: 15px;
    font-size: 24px;
    font-weight: 700;
  `;

  const message = document.createElement("p");
  message.textContent = "Bạn đã đăng xuất thành công. Đang chuyển hướng về trang đăng nhập...";
  message.style.cssText = `
    color: #666;
    margin-bottom: 25px;
    line-height: 1.6;
  `;

  const spinner = document.createElement("div");
  spinner.style.cssText = `
    width: 30px;
    height: 30px;
    border: 3px solid #f3f3f3;
    border-top: 3px solid #11998e;
    border-radius: 50%;
    animation: spin 1s linear infinite;
    margin: 0 auto;
  `;

  const style = document.createElement("style");
  style.textContent = `
    @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
    @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    @keyframes slideUp { from { transform: translateY(30px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
    @keyframes bounce { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.1); } }
  `;
  document.head.appendChild(style);

  notification.appendChild(icon);
  notification.appendChild(title);
  notification.appendChild(message);
  notification.appendChild(spinner);
  overlay.appendChild(notification);
  document.body.appendChild(overlay);

  setTimeout(() => {
    overlay.remove();
    style.remove();
  }, 3000);
}

function confirmLogout() {
  if (typeof Swal !== "undefined") {
    Swal.fire({
      title: "Xác nhận đăng xuất",
      text: "Bạn có chắc chắn muốn đăng xuất khỏi hệ thống?",
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#ff416c",
      cancelButtonColor: "#1a2980",
      confirmButtonText: "Đăng xuất",
      cancelButtonText: "Hủy",
      reverseButtons: true,
      background: "white",
      customClass: {
        title: "swal-title",
        confirmButton: "swal-confirm-btn",
        cancelButton: "swal-cancel-btn",
      },
    }).then((result) => {
      if (result.isConfirmed) logout();
    });
  } else {
    if (confirm("Bạn có chắc chắn muốn đăng xuất?")) logout();
  }
}

// ====================== INIT ======================
document.addEventListener("DOMContentLoaded", function () {
  console.log("🚀 Khởi tạo máy tính Gaussian Plume - Phiên bản 5.1.1");
  console.log("✅ Đầu vào tải lượng là g/s (mặc định 100 g/s)");

  // Load user
  loadUserInfo();

  // Init chart placeholder
  const chartElement = $("concentrationChart");
  if (chartElement) {
    chartElement.innerHTML = `
      <div style="text-align: center; padding: 100px 20px; color: #666;">
        <i class="fas fa-chart-line fa-3x"></i><br><br>
        <h3>Biểu đồ Gaussian Plume</h3>
        <p>Sử dụng hệ số từ PDF - Thực hiện tính toán để xem kết quả</p>
        <p><small>Đầu vào tải lượng: g/s</small></p>
      </div>
    `;
  }

  // Tabs
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", function () {
      const tabName = this.getAttribute("data-tab");
      switchTab(tabName);
    });
  });

  // Buttons (check tồn tại để khỏi lỗi)
  if ($("calculateBtn")) $("calculateBtn").addEventListener("click", calculateGaussianPlume);
  if ($("exportBtn")) $("exportBtn").addEventListener("click", exportResults);
  if ($("resetBtn")) $("resetBtn").addEventListener("click", resetForm);

  // Logout
  const logoutBtn = $("logoutBtn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      confirmLogout();
    });
  }

  // Ctrl + L logout
  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "l") {
      e.preventDefault();
      confirmLogout();
    }
  });

  // Chart control events (nếu còn giữ select trong HTML)
  const chartTypeSelect = $("chartType");
  if (chartTypeSelect) chartTypeSelect.addEventListener("change", updateChart);

  const concentrationUnitSelect = $("concentrationUnit");
  if (concentrationUnitSelect) concentrationUnitSelect.addEventListener("change", updateChart);

  // Enter để tính
  document.querySelectorAll("input").forEach((input) => {
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") calculateGaussianPlume();
    });
  });

  // Hint emission unit
  const emissionInput = $("emissionRate");
  if (emissionInput) {
    emissionInput.addEventListener("focus", function () {
      console.log("💡 Lưu ý: Nhập tải lượng theo đơn vị g/s (ví dụ: 100 g/s)");
    });
  }

  console.log("✅ Khởi tạo hoàn tất! Sẵn sàng tính toán.");
});
